#!/usr/bin/env python3
"""Generate the 16-week AI engineer plan as a PDF the tracker can import.

Usage: python3 tools/make_plan_pdf.py [output.pdf]
Requires: pip install reportlab
Edit PLAN below to change the plan, then re-import the PDF in the app (ticks are kept).
"""
import sys
from urllib.parse import quote_plus
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether


# Verified direct links (checked against YouTube oEmbed title and channel). Anything not listed falls back to a search link.
VERIFIED = {
    "Andrej Karpathy Intro to Large Language Models": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
    "3Blue1Brown Large Language Models explained briefly": "https://www.youtube.com/watch?v=LPZh9BOjkQs",
    "3Blue1Brown Attention in transformers visually explained": "https://www.youtube.com/watch?v=eMlx5fFNoYc",
    "Andrej Karpathy Deep Dive into LLMs like ChatGPT": "https://www.youtube.com/watch?v=7xTGNNLPyMI",
    "Andrej Karpathy How I use LLMs": "https://www.youtube.com/watch?v=EWvNQjAaOHw",
    "Andrej Karpathy Let's build the GPT Tokenizer": "https://www.youtube.com/watch?v=zduSFxRajkE",
    "Andrej Karpathy Software Is Changing Again YC": "https://www.youtube.com/watch?v=LCEmiRjPEtQ",
    "AI Engineer prompt engineering talk": "https://www.youtube.com/watch?v=hkhDdcM5V94",
    "embeddings vector search explained for engineers": "https://www.youtube.com/watch?v=rw1YfQQttfo",
    "AI Engineer RAG talk retrieval hybrid search": "https://www.youtube.com/watch?v=KJsUHnwSvTY",
    "context engineering LLM agents talk": "https://www.youtube.com/watch?v=VvkhYWFWaKI",
    "Hamel Husain evals LLM talk": "https://www.youtube.com/watch?v=eLXF0VojuSs",
    "Building Effective Agents Anthropic AI Engineer": "https://www.youtube.com/watch?v=D7_ipDqhtwk",
    "Andrew Ng agentic design patterns reflection tool use planning": "https://www.youtube.com/watch?v=sal78ACtGTc",
    "Model Context Protocol workshop Anthropic AI Engineer": "https://www.youtube.com/watch?v=kQmXtrmQ5Zg",
    "Stanford CS336 Language Modeling from Scratch": "https://www.youtube.com/playlist?list=PLoROMvodv4rOY23Y0BoGoBGgQ1zmU_MT_",
}


def yt(q):
    return VERIFIED.get(q) or "https://www.youtube.com/results?search_query=" + quote_plus(q)


def web(q):
    return "https://www.google.com/search?q=" + quote_plus(q)


ANTHROPIC_AGENTS = "https://www.anthropic.com/engineering/building-effective-agents"
MCP = "https://modelcontextprotocol.io"
PGVECTOR = "https://github.com/pgvector/pgvector"
HAMEL_EVALS = "https://hamel.dev/blog/posts/evals/"

# (phase title, [(week title, [(task text, url or None)])])
PLAN = [
    ("Phase 1: Foundations (Weeks 1-3)", [
        ("Week 1: How LLMs work", [
            ("Watch: Intro to Large Language Models (Karpathy, ~1h)", yt("Andrej Karpathy Intro to Large Language Models")),
            ("Watch: Large Language Models explained briefly (3Blue1Brown, 8 min)", yt("3Blue1Brown Large Language Models explained briefly")),
            ("Watch: Attention in transformers, step-by-step (3Blue1Brown, 26 min)", yt("3Blue1Brown Attention in transformers visually explained")),
            ("Write 1 page in your own words: tokens, context window, temperature, hallucination", None),
        ]),
        ("Week 2: Deep dive and tooling landscape", [
            ("Watch: Deep Dive into LLMs like ChatGPT (Karpathy, ~3.5h, split over 2 sittings)", yt("Andrej Karpathy Deep Dive into LLMs like ChatGPT")),
            ("Watch: How I Use LLMs (Karpathy, ~2h10)", yt("Andrej Karpathy How I use LLMs")),
            ("Optional: Let's build the GPT Tokenizer (Karpathy, ~2h15)", yt("Andrej Karpathy Let's build the GPT Tokenizer")),
            ("Set up Python env, API keys, and a project repo for the whole plan", None),
        ]),
        ("Week 3: Raw API calls, no frameworks", [
            ("Read: Anthropic API docs - Messages, streaming, tool use", "https://docs.anthropic.com"),
            ("Build: CLI chatbot with streaming, system prompt, and token/cost tracking", None),
            ("Build: structured output (JSON schema) extractor with pydantic validation", None),
            ("Build: one tool-calling loop (e.g. weather or calculator tool) by hand", None),
            ("Watch: Software Is Changing (Again) (Karpathy, YC, 40 min)", yt("Andrej Karpathy Software Is Changing Again YC")),
        ]),
    ]),
    ("Phase 2: Core application patterns (Weeks 4-8)", [
        ("Week 4: Prompting as engineering", [
            ("Read: Anthropic prompt engineering guide", web("Anthropic prompt engineering overview docs")),
            ("Watch: Prompt Workshop with Zack Witten (AI Engineer, ~1h35)", yt("AI Engineer prompt engineering talk")),
            ("Build: prompt library with versioned prompts and few-shot examples", None),
            ("Experiment: compare 3 prompt variants on 10 test inputs and record results", None),
        ]),
        ("Week 5: Embeddings and vector search", [
            ("Watch: Embeddings & Vector Databases Explained (10 min)", yt("embeddings vector search explained for engineers")),
            ("Set up Postgres with pgvector", PGVECTOR),
            ("Build: ingestion pipeline (load, chunk, embed, store) for a doc corpus you care about", None),
            ("Compare 2 chunking strategies on 10 questions", None),
        ]),
        ("Week 6: RAG end to end", [
            ("Watch: RAG for VPs of AI (Jerry Liu, AI Engineer, 27 min)", yt("AI Engineer RAG talk retrieval hybrid search")),
            ("Build: question answering with citations over your corpus", None),
            ("Add hybrid search (BM25 plus vector) and a reranker", None),
            ("Add query rewriting and measure the difference", None),
        ]),
        ("Week 7: Tools and context engineering", [
            ("Watch: Advanced Context Engineering for Agents (Dex Horthy, 15 min)", yt("context engineering LLM agents talk")),
            ("Design 3 tool schemas with clear descriptions and error messages", None),
            ("Implement prompt caching and measure cost and latency savings", web("Anthropic prompt caching docs")),
            ("Add conversation memory and summarisation to your app", None),
        ]),
        ("Week 8: Project 1 - RAG app", [
            ("Build a simple web UI (FastAPI plus minimal frontend)", None),
            ("Add citations, streaming responses, and basic error handling", None),
            ("Write the README: architecture diagram, setup, known limits", None),
            ("Demo it to a colleague and collect 5 pieces of feedback", None),
        ]),
    ]),
    ("Phase 3: Evals and reliability (Weeks 9-11)", [
        ("Week 9: Eval fundamentals", [
            ("Read: Your AI Product Needs Evals (Hamel Husain)", HAMEL_EVALS),
            ("Watch: Domain Specific LLM Evaluation Systems (Hamel Husain, AI Engineer, 19 min)", yt("Hamel Husain evals LLM talk")),
            ("Build a golden dataset of 30+ questions with expected answers from Project 1", None),
            ("Do an error analysis pass: read 50 outputs and categorise failures", None),
        ]),
        ("Week 10: Automated evals", [
            ("Implement retrieval metrics (recall at k, MRR)", None),
            ("Implement an LLM-as-judge and calibrate it against 20 human labels", None),
            ("Wire the eval suite into CI so prompt changes run regressions", None),
            ("Improve one metric by at least 10 percent and document what changed", None),
        ]),
        ("Week 11: Observability and guardrails", [
            ("Add tracing (Langfuse, LangSmith, Braintrust or OpenTelemetry)", web("Langfuse LLM observability quickstart")),
            ("Add cost, latency and error dashboards", None),
            ("Test prompt injection against your app and add defences", web("prompt injection defenses LLM applications")),
            ("Add PII handling and output validation", None),
        ]),
    ]),
    ("Phase 4: Agents and MCP (Weeks 12-14)", [
        ("Week 12: Agent fundamentals", [
            ("Read: Building Effective Agents (Anthropic)", ANTHROPIC_AGENTS),
            ("Watch: How We Build Effective Agents (Barry Zhang, Anthropic, 15 min)", yt("Building Effective Agents Anthropic AI Engineer")),
            ("Watch: What's next for AI agentic workflows (Andrew Ng, 14 min)", yt("Andrew Ng agentic design patterns reflection tool use planning")),
            ("Build: a plan, act, observe agent loop with 3 tools and a step limit", None),
        ]),
        ("Week 13: MCP and the Agent SDK", [
            ("Read: Model Context Protocol docs", MCP),
            ("Watch: Building Agents with MCP, full workshop (Mahesh Murag, Anthropic, ~1h45)", yt("Model Context Protocol workshop Anthropic AI Engineer")),
            ("Build: an MCP server exposing a real system you use", None),
            ("Build the same agent with the Claude Agent SDK and compare with your hand-rolled loop", web("Claude Agent SDK documentation")),
        ]),
        ("Week 14: Project 2 - an agent that does real work", [
            ("Choose a use case (code review bot, support triage, or data analysis)", None),
            ("Add human-in-the-loop approval for risky actions", None),
            ("Add evals and tracing to the agent", None),
            ("Add model routing and caching to control cost", None),
            ("Write up failure modes you found", None),
        ]),
    ]),
    ("Phase 5: Production and specialisation (Weeks 15-16)", [
        ("Week 15: Production concerns", [
            ("Read: AI Engineering by Chip Huyen (chapters on deployment and evals)", web("AI Engineering Chip Huyen book")),
            ("Add provider fallbacks, retries, rate limits and queues for long calls", None),
            ("Set up prompt and model versioning with a rollback path", None),
            ("Review security and compliance concerns for your domain", None),
        ]),
        ("Week 16: Specialise and ship", [
            ("Pick one: fine-tuning and open models, multimodal, evals and safety, or domain AI", None),
            ("Watch 2 deep dives for your chosen path (Stanford CS336 playlist, Raschka, Hugging Face)", yt("Stanford CS336 Language Modeling from Scratch")),
            ("Deploy Project 2 for real users, even if only your team", None),
            ("Write a post or give a team demo about what you built and learned", None),
        ]),
    ]),
]


def build(path):
    base = ParagraphStyle("b", fontName="Helvetica", fontSize=10.5, leading=15)
    title = ParagraphStyle("t", parent=base, fontName="Helvetica-Bold", fontSize=22, leading=28, spaceAfter=4)
    sub = ParagraphStyle("s", parent=base, textColor="#555555", spaceAfter=14)
    phase = ParagraphStyle("p", parent=base, fontName="Helvetica-Bold", fontSize=15, leading=20, spaceBefore=16, spaceAfter=4)
    week = ParagraphStyle("w", parent=base, fontName="Helvetica-Bold", fontSize=12, leading=16, spaceBefore=8, spaceAfter=2)
    task = ParagraphStyle("k", parent=base, leftIndent=6 * mm, firstLineIndent=-6 * mm, spaceAfter=2)

    story = [
        Paragraph("AI Engineer Learning Plan (16 weeks)", title),
        Paragraph("Upload this PDF to the AI Learning Tracker. Each line starting with [ ] is a task; blue text is a link.", sub),
    ]
    for ph, weeks in PLAN:
        story.append(Paragraph(ph, phase))
        for wt, tasks in weeks:
            block = [Paragraph(wt, week)]
            for text, url in tasks:
                body = f'<a href="{url}" color="#1a56c4">{text}</a>' if url else text
                block.append(Paragraph(f"[ ] {body}", task))
            story.append(KeepTogether(block))
        story.append(Spacer(1, 2))
    SimpleDocTemplate(path, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                      topMargin=18 * mm, bottomMargin=18 * mm, title="AI Engineer Learning Plan").build(story)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "sample/plan.pdf"
    build(out)
    n = sum(len(t) for _, ws in PLAN for _, t in ws)
    print(f"wrote {out}: {sum(len(w) for _, w in PLAN)} weeks, {n} tasks")
