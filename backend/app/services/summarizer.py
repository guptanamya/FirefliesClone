"""Deterministic, dependency-free "AI notes" generator.

Real speech-to-text and LLM calls are out of scope for the assignment, so this
module produces Fireflies-style notes from transcript text using simple
extractive NLP:

* keywords   – most frequent non-stopword terms (unigrams + bigrams)
* overview   – the highest-scoring sentences (keyword density), in order
* chapters   – the transcript split into time-balanced blocks, each titled by
               its dominant keyword
* action items – sentences with commitment phrases ("I'll", "we need to",
               "follow up", ...), attributed to the speaker who said them
* notes      – one markdown bullet per chapter

The interface (`generate_notes`) is the seam where an LLM-backed implementation
could be dropped in without touching the API layer.
"""
from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Protocol, Sequence

STOPWORDS = set(
    """
    a about above after again against all also am an and any are aren't as at be because been before
    being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't
    down during each few for from further get got had hadn't has hasn't have haven't having he he'd he'll
    he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it
    it's its itself just let let's like me more most mustn't my myself no nor not of off on once only or
    other ought our ours ourselves out over own really right same say she she'd she'll she's should
    shouldn't so some such than that that's the their theirs them themselves then there there's these
    they they'd they'll they're they've think this those through to too under until up us very was wasn't
    we we'd we'll we're we've were weren't what what's when when's where where's which while who who's
    whom why why's will with won't would wouldn't yeah yes you you'd you'll you're you've your yours
    yourself yourselves okay ok um uh going go know want need make sure thing things well actually good
    great one two lot kind sort bit maybe probably mean see look sounds sound now still back next thanks
    thank time today week guys welcome hello hey hi joining join call meeting meetings team send everyone something anything everything way pretty much even quite gonna
    """.split()
)

ACTION_PATTERNS = re.compile(
    r"\b(i'll|i will|we'll|we will|i can take|i'm going to|we need to|you need to|"
    r"need to|follow up|action item|to-do|todo|will send|will share|by (monday|tuesday|wednesday|"
    r"thursday|friday|end of (the )?(day|week))|can you|could you|please)\b",
    re.IGNORECASE,
)


class SegmentLike(Protocol):
    text: str
    start_time: float


@dataclass
class GeneratedChapter:
    title: str
    start_time: float
    summary: str


@dataclass
class GeneratedActionItem:
    text: str
    segment_index: int
    assignee: str | None


@dataclass
class GeneratedNotes:
    overview: str
    notes: str
    keywords: list[str]
    chapters: list[GeneratedChapter] = field(default_factory=list)
    action_items: list[GeneratedActionItem] = field(default_factory=list)


_WORD = re.compile(r"[a-zA-Z][a-zA-Z'\-]+")
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?])\s+")


def _tokens(text: str) -> list[str]:
    return [w.lower().strip("'-") for w in _WORD.findall(text)]


def _content_tokens(text: str) -> list[str]:
    return [t for t in _tokens(text) if t not in STOPWORDS and len(t) > 2]


def extract_keywords(texts: Sequence[str], limit: int = 6) -> list[str]:
    unigrams: Counter[str] = Counter()
    bigrams: Counter[str] = Counter()
    for text in texts:
        toks = _content_tokens(text)
        unigrams.update(toks)
        bigrams.update(f"{a} {b}" for a, b in zip(toks, toks[1:]) if a != b)

    scored: Counter[str] = Counter()
    for phrase, count in bigrams.items():
        if count >= 2:
            scored[phrase] = count * 2.5
    for word, count in unigrams.items():
        scored[word] = count

    keywords: list[str] = []
    for phrase, _ in scored.most_common():
        # skip terms already covered by a chosen phrase
        if any(phrase in k or k in phrase for k in keywords):
            continue
        keywords.append(phrase)
        if len(keywords) == limit:
            break
    return keywords


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE_SPLIT.split(text) if len(s.split()) >= 5]


def _score(sentence: str, weights: Counter[str]) -> float:
    toks = _content_tokens(sentence)
    if not toks:
        return 0.0
    return sum(weights[t] for t in toks) / (len(toks) ** 0.6)


def _clean_action(sentence: str) -> str:
    sentence = re.sub(r"^(so|and|okay|ok|yeah|alright|great)[,\s]+", "", sentence.strip(), flags=re.I)
    sentence = sentence.rstrip(".!? ")
    return sentence[:1].upper() + sentence[1:]


def _fmt_ts(seconds: float) -> str:
    m, s = divmod(int(seconds), 60)
    return f"{m:02d}:{s:02d}"


def generate_notes(
    segments: Sequence[SegmentLike],
    speakers: Sequence[str | None],
    participant_names: Sequence[str] = (),
) -> GeneratedNotes:
    """Build summary, chapters and action items from transcript segments.

    ``speakers[i]`` is the speaker name of ``segments[i]``.
    """
    if not segments:
        return GeneratedNotes(overview="", notes="", keywords=[])

    texts = [s.text for s in segments]
    keywords = extract_keywords(texts)
    weights = Counter(t for text in texts for t in _content_tokens(text))

    # ---- overview: top 3 sentences, kept in transcript order
    candidates: list[tuple[float, int, str]] = []
    for idx, text in enumerate(texts):
        for sent in _sentences(text):
            candidates.append((_score(sent, weights), idx, sent))
    top = sorted(sorted(candidates, reverse=True)[:3], key=lambda c: c[1])
    duration_min = max(1, round(segments[-1].start_time / 60))
    people = list(dict.fromkeys(n for n in (participant_names or speakers) if n))
    who = ", ".join(people[:-1]) + f" and {people[-1]}" if len(people) > 1 else (people[0] if people else "the team")
    intro = f"In this {duration_min}-minute meeting, {who} discussed {', '.join(keywords[:3]) or 'several topics'}."
    overview = " ".join([intro] + [s for _, _, s in top])

    # ---- chapters: time-balanced blocks
    n_chapters = max(1, min(6, len(segments) // 5))
    block = max(1, len(segments) // n_chapters)
    chapters: list[GeneratedChapter] = []
    for c in range(n_chapters):
        start = c * block
        end = len(segments) if c == n_chapters - 1 else (c + 1) * block
        chunk = texts[start:end]
        kw = extract_keywords(chunk, limit=2)
        title = " & ".join(k.title() for k in kw) if kw else f"Part {c + 1}"
        sents = [s for t in chunk for s in _sentences(t)]
        best = max(sents, key=lambda s: _score(s, weights)) if sents else chunk[0]
        chapters.append(GeneratedChapter(title=title, start_time=segments[start].start_time, summary=best))

    # ---- action items
    actions: list[GeneratedActionItem] = []
    seen: set[str] = set()
    for idx, text in enumerate(texts):
        for sent in _sentences(text):
            if ACTION_PATTERNS.search(sent) and not sent.endswith("?"):
                cleaned = _clean_action(sent)
                key = cleaned.lower()[:60]
                if key in seen:
                    continue
                seen.add(key)
                actions.append(GeneratedActionItem(cleaned, idx, speakers[idx]))
    actions = actions[:8]

    notes = "\n".join(f"- **{ch.title}** ({_fmt_ts(ch.start_time)}): {ch.summary}" for ch in chapters)
    return GeneratedNotes(overview=overview, notes=notes, keywords=keywords, chapters=chapters, action_items=actions)
