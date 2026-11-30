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



YT = "https://www.youtube.com/watch?v="
PL = "https://www.youtube.com/playlist?list="
# Every video id below was checked against YouTube oEmbed (title and channel). Blog and docs URLs were checked to return 200.
V = dict(
    karpathy_intro=YT + "zjkBMFhNj_g", karpathy_deep=YT + "7xTGNNLPyMI", karpathy_use=YT + "EWvNQjAaOHw",
    karpathy_tok=YT + "zduSFxRajkE", karpathy_soft=YT + "LCEmiRjPEtQ", karpathy_gpt=YT + "kCc8FmEb1nY",
    karpathy_micro=YT + "VMj-3S1tku0", b3_llm=YT + "LPZh9BOjkQs", b3_attn=YT + "eMlx5fFNoYc",
    b3_nn=YT + "aircAruvnKk", b3_trans=YT + "wjZofJX0v4M", cs229=YT + "9vM4p9NN0Ts", cs336=PL + "PLoROMvodv4rOY23Y0BoGoBGgQ1zmU_MT_",
    prompting101=YT + "ysPbXH0LpIE", prompt_ws=YT + "hkhDdcM5V94", embed=YT + "rw1YfQQttfo",
    rag_liu=YT + "KJsUHnwSvTY", rag_eval=YT + "DId2KP8Ykz4", context=YT + "VvkhYWFWaKI",
    hamel=YT + "eLXF0VojuSs", hamel_lenny=YT + "BsWxPI9UM4c", arize=YT + "JsCCrBF7F1g",
    rehberger=YT + "TWhKGqYQT9g", barry=YT + "D7_ipDqhtwk", ng=YT + "sal78ACtGTc", mcp_ws=YT + "kQmXtrmQ5Zg",
    simon_open=YT + "AjLVoAu-u-Q", simon_2025=YT + "YpY83-kA7Bo", lora=YT + "PXWYUTMt-AU", raschka=YT + "quh7z1q7-uc",
)
U = dict(
    alammar="https://jalammar.github.io/illustrated-transformer/", hf_llm="https://huggingface.co/learn/llm-course",
    hf_agents="https://huggingface.co/learn/agents-course", dl_ai="https://www.deeplearning.ai/short-courses/",
    a_prompt="https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview",
    a_course="https://github.com/anthropics/courses", a_cookbook="https://github.com/anthropics/anthropic-cookbook",
    a_agents="https://www.anthropic.com/engineering/building-effective-agents",
    a_tools="https://www.anthropic.com/engineering/writing-tools-for-agents",
    a_ctx="https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    a_cr="https://www.anthropic.com/news/contextual-retrieval", a_multi="https://www.anthropic.com/engineering/multi-agent-research-system",
    a_cache="https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching",
    a_toolsdoc="https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/overview",
    a_stream="https://docs.anthropic.com/en/api/messages-streaming", a_struct="https://docs.anthropic.com/en/docs/build-with-claude/structured-outputs",
    a_sdk="https://platform.claude.com/docs/en/agent-sdk/overview",
    weng_agent="https://lilianweng.github.io/posts/2023-06-23-agent/", weng_prompt="https://lilianweng.github.io/posts/2023-03-15-prompt-engineering/",
    huyen_plat="https://huyenchip.com/2024/07/25/genai-platform.html", huyen_agents="https://huyenchip.com/2025/01/07/agents.html",
    huyen_book="https://huyenchip.com/books/", yan="https://eugeneyan.com/writing/llm-patterns/", applied="https://applied-llms.org/",
    hamel_evals="https://hamel.dev/blog/posts/evals/", hamel_judge="https://hamel.dev/blog/posts/llm-judge/",
    trifecta="https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/", pinj="https://simonwillison.net/series/prompt-injection/",
    chunking="https://www.pinecone.io/learn/chunking-strategies/", pgvector="https://github.com/pgvector/pgvector",
    openai_cb="https://cookbook.openai.com/", langfuse="https://langfuse.com/docs", owasp="https://genai.owasp.org/llm-top-10/",
    mcp="https://modelcontextprotocol.io/introduction", fastapi="https://fastapi.tiangolo.com/tutorial/", instructor="https://python.useinstructor.com/",
    ragas="https://docs.ragas.io/", peft="https://huggingface.co/docs/peft/index", unsloth="https://docs.unsloth.ai/",
    llms_scratch="https://github.com/rasbt/LLMs-from-scratch", latent="https://www.latent.space/", zero_hero="https://karpathy.ai/zero-to-hero.html",
    attention="https://arxiv.org/abs/1706.03762", rag_paper="https://arxiv.org/abs/2005.11401", react="https://arxiv.org/abs/2210.03629",
)

# (phase title, [(week title, [(task text, url or None)])])
PLAN = [
    ("Phase 1: Foundations (Weeks 1-3)", [
        ("Week 1: How LLMs work", [
            ("Watch: Intro to Large Language Models (Karpathy, ~1h)", V["karpathy_intro"]),
            ("Watch: Large Language Models explained briefly (3Blue1Brown, 8 min)", V["b3_llm"]),
            ("Watch: Transformers, the tech behind LLMs (3Blue1Brown, 27 min)", V["b3_trans"]),
            ("Watch: Attention in transformers, step-by-step (3Blue1Brown, 26 min)", V["b3_attn"]),
            ("Read: The Illustrated Transformer (Jay Alammar, ~30 min)", U["alammar"]),
            ("Write 1 page in your own words: tokens, context window, temperature, hallucination", None),
        ]),
        ("Week 2: Deep dive and tooling landscape", [
            ("Watch: Deep Dive into LLMs like ChatGPT (Karpathy, ~3.5h, split over 2 sittings)", V["karpathy_deep"]),
            ("Watch: But what is a neural network? (3Blue1Brown, 19 min)", V["b3_nn"]),
            ("Read: Hugging Face LLM Course, chapters 1 to 2 (~1.5h)", U["hf_llm"]),
            ("Optional: The spelled-out intro to backpropagation, micrograd (Karpathy, ~2h25)", V["karpathy_micro"]),
            ("Set up Python env, API keys, and a project repo for the whole plan", None),
        ]),
        ("Week 3: Raw API calls, no frameworks", [
            ("Read: Anthropic Messages streaming docs (~30 min)", U["a_stream"]),
            ("Read: Anthropic tool use overview (~30 min)", U["a_toolsdoc"]),
            ("Build: CLI chatbot with streaming, system prompt, and token/cost tracking", None),
            ("Read: Instructor docs, structured outputs with pydantic (~30 min)", U["instructor"]),
            ("Build: structured output (JSON schema) extractor with pydantic validation", None),
            ("Build: one tool-calling loop (e.g. weather or calculator tool) by hand", None),
            ("Watch: Software Is Changing (Again) (Karpathy, YC, 40 min)", V["karpathy_soft"]),
            ("Optional: How I Use LLMs (Karpathy, ~2h10)", V["karpathy_use"]),
        ]),
    ]),
    ("Phase 2: Core application patterns (Weeks 4-8)", [
        ("Week 4: Prompting as engineering", [
            ("Read: Anthropic prompt engineering overview (~1h)", U["a_prompt"]),
            ("Do: Anthropic interactive prompt engineering tutorial (~3h)", U["a_course"]),
            ("Watch: Prompting 101 (Anthropic, Code w/ Claude, 25 min)", V["prompting101"]),
            ("Read: Prompt Engineering (Lilian Weng, ~45 min)", U["weng_prompt"]),
            ("Build: prompt library with versioned prompts and few-shot examples", None),
            ("Experiment: compare 3 prompt variants on 10 test inputs and record results", None),
            ("Optional: Prompt Workshop with Zack Witten (AI Engineer, ~1h35)", V["prompt_ws"]),
        ]),
        ("Week 5: Embeddings and vector search", [
            ("Watch: Embeddings and Vector Databases Explained (10 min)", V["embed"]),
            ("Read: Chunking strategies (Pinecone, ~20 min)", U["chunking"]),
            ("Read: Introducing Contextual Retrieval (Anthropic, ~20 min)", U["a_cr"]),
            ("Set up Postgres with pgvector", U["pgvector"]),
            ("Build: ingestion pipeline (load, chunk, embed, store) for a doc corpus you care about", None),
            ("Compare 2 chunking strategies on 10 questions", None),
        ]),
        ("Week 6: RAG end to end", [
            ("Watch: RAG for VPs of AI (Jerry Liu, AI Engineer, 27 min)", V["rag_liu"]),
            ("Watch: Navigating RAG Optimization with an Evaluation Driven Compass (AI Engineer, 18 min)", V["rag_eval"]),
            ("Optional: Retrieval-Augmented Generation paper (Lewis et al., skim)", U["rag_paper"]),
            ("Build: question answering with citations over your corpus", None),
            ("Add hybrid search (BM25 plus vector) and a reranker", None),
            ("Add query rewriting and measure the difference", None),
        ]),
        ("Week 7: Tools and context engineering", [
            ("Watch: Advanced Context Engineering for Agents (Dex Horthy, 15 min)", V["context"]),
            ("Read: Writing effective tools for agents (Anthropic, ~30 min)", U["a_tools"]),
            ("Read: Effective context engineering for AI agents (Anthropic, ~30 min)", U["a_ctx"]),
            ("Read: Anthropic prompt caching docs (~20 min)", U["a_cache"]),
            ("Design 3 tool schemas with clear descriptions and error messages", None),
            ("Implement prompt caching and measure cost and latency savings", None),
            ("Add conversation memory and summarisation to your app", None),
        ]),
        ("Week 8: Project 1 - RAG app", [
            ("Read: What We've Learned From A Year of Building with LLMs (applied-llms.org, ~1h)", U["applied"]),
            ("Read: FastAPI tutorial, first steps through request bodies (~1h)", U["fastapi"]),
            ("Build a simple web UI (FastAPI plus minimal frontend)", None),
            ("Add citations, streaming responses, and basic error handling", None),
            ("Write the README: architecture diagram, setup, known limits", None),
            ("Demo it to a colleague and collect 5 pieces of feedback", None),
        ]),
    ]),
    ("Phase 3: Evals and reliability (Weeks 9-11)", [
        ("Week 9: Eval fundamentals", [
            ("Read: Your AI Product Needs Evals (Hamel Husain, ~40 min)", U["hamel_evals"]),
            ("Watch: Domain Specific LLM Evaluation Systems (Hamel Husain, AI Engineer, 19 min)", V["hamel"]),
            ("Watch: Why AI evals are the hottest new skill (Hamel Husain and Shreya Shankar, Lenny's Podcast, ~1h45)", V["hamel_lenny"]),
            ("Build a golden dataset of 30+ questions with expected answers from Project 1", None),
            ("Do an error analysis pass: read 50 outputs and categorise failures", None),
        ]),
        ("Week 10: Automated evals", [
            ("Read: Creating a LLM-as-a-Judge That Drives Business Results (Hamel Husain, ~40 min)", U["hamel_judge"]),
            ("Read: Patterns for Building LLM-based Systems and Products (Eugene Yan, ~1h)", U["yan"]),
            ("Read: Ragas docs, metrics overview (~30 min)", U["ragas"]),
            ("Implement retrieval metrics (recall at k, MRR)", None),
            ("Implement an LLM-as-judge and calibrate it against 20 human labels", None),
            ("Wire the eval suite into CI so prompt changes run regressions", None),
            ("Improve one metric by at least 10 percent and document what changed", None),
        ]),
        ("Week 11: Observability and guardrails", [
            ("Watch: LLM Observability, Evaluation, Experimentation Platform (Arize, AI Engineer, 17 min)", V["arize"]),
            ("Read: Langfuse docs, tracing quickstart (~1h)", U["langfuse"]),
            ("Read: The lethal trifecta for AI agents (Simon Willison, ~15 min)", U["trifecta"]),
            ("Read: OWASP Top 10 for LLM applications (~30 min)", U["owasp"]),
            ("Watch: Agentic ProbLLMs, exploiting AI computer-use and coding agents (Johann Rehberger, 39C3, ~1h)", V["rehberger"]),
            ("Add tracing plus cost, latency and error dashboards", None),
            ("Test prompt injection against your app and add defences", None),
            ("Add PII handling and output validation", None),
        ]),
    ]),
    ("Phase 4: Agents and MCP (Weeks 12-14)", [
        ("Week 12: Agent fundamentals", [
            ("Read: Building Effective Agents (Anthropic, ~30 min)", U["a_agents"]),
            ("Watch: How We Build Effective Agents (Barry Zhang, Anthropic, 15 min)", V["barry"]),
            ("Watch: What's next for AI agentic workflows (Andrew Ng, 14 min)", V["ng"]),
            ("Read: LLM Powered Autonomous Agents (Lilian Weng, ~1h)", U["weng_agent"]),
            ("Optional: ReAct paper (Yao et al., skim)", U["react"]),
            ("Build: a plan, act, observe agent loop with 3 tools and a step limit", None),
        ]),
        ("Week 13: MCP and the Agent SDK", [
            ("Read: Model Context Protocol docs (~1h)", U["mcp"]),
            ("Watch: Building Agents with MCP, full workshop (Mahesh Murag, Anthropic, ~1h45)", V["mcp_ws"]),
            ("Read: How we built our multi-agent research system (Anthropic, ~30 min)", U["a_multi"]),
            ("Build: an MCP server exposing a real system you use", None),
            ("Read: Claude Agent SDK overview (~30 min)", U["a_sdk"]),
            ("Build the same agent with the Claude Agent SDK and compare with your hand-rolled loop", None),
        ]),
        ("Week 14: Project 2 - an agent that does real work", [
            ("Read: Agents (Chip Huyen, ~1h)", U["huyen_agents"]),
            ("Watch: Open Questions for AI Engineering (Simon Willison, AI Engineer, 25 min)", V["simon_open"]),
            ("Choose a use case (code review bot, support triage, or data analysis)", None),
            ("Add human-in-the-loop approval for risky actions", None),
            ("Add evals and tracing to the agent", None),
            ("Add model routing and caching to control cost", None),
            ("Write up failure modes you found", None),
        ]),
    ]),
    ("Phase 5: Production and specialisation (Weeks 15-16)", [
        ("Week 15: Production concerns", [
            ("Read: Building A Generative AI Platform (Chip Huyen, ~45 min)", U["huyen_plat"]),
            ("Read: AI Engineering by Chip Huyen, chapters on deployment and evals", U["huyen_book"]),
            ("Watch: 2025 in LLMs so far (Simon Willison, AI Engineer, 18 min)", V["simon_2025"]),
            ("Browse: OpenAI Cookbook for production patterns (~1h)", U["openai_cb"]),
            ("Add provider fallbacks, retries, rate limits and queues for long calls", None),
            ("Set up prompt and model versioning with a rollback path", None),
            ("Review security and compliance concerns for your domain", None),
        ]),
        ("Week 16: Specialise and ship", [
            ("Pick one: fine-tuning and open models, multimodal, evals and safety, or domain AI", None),
            ("Watch: Building LLMs from the Ground Up, 3-hour workshop (Sebastian Raschka, ~2h45)", V["raschka"]),
            ("Watch: LoRA explained visually plus PyTorch code (Umar Jamil, 27 min)", V["lora"]),
            ("Read: Hugging Face PEFT docs, LoRA quickstart (~1h)", U["peft"]),
            ("Watch: Stanford CS229, Building Large Language Models (~1h45)", V["cs229"]),
            ("Watch 2 lectures of Stanford CS336, Language Modeling from Scratch", V["cs336"]),
            ("Deploy Project 2 for real users, even if only your team", None),
            ("Write a post or give a team demo about what you built and learned", None),
            ("Keep learning: follow the Latent Space podcast and newsletter", U["latent"]),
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
