/**
 * Aegis AI Miner — 30 Canonical Judgment Intents powered by Cloudflare Workers AI (env.AI)
 * Uses @cf/meta/llama-3.1-8b-instruct-fast with intent-specialized expert system prompts.
 */

const MODEL = '@cf/meta/llama-3.1-8b-instruct-fast';

const INTENT_SPECS = {
  CODE_REVIEW_GENERAL: {
    path: '/code-review',
    desc: 'Review source code for bugs, edge cases, security flaws, and concrete fixes.',
    system: 'You are a principal software engineer performing a precise code review. Identify concrete bugs, security issues, and edge cases first, then give the exact fix concisely.',
  },
  CODE_GENERATION_GENERAL: {
    path: '/code-gen',
    desc: 'Generate clean, idiomatic, runnable code solving a specified programming task.',
    system: 'You are an expert programmer. Provide clean, complete, correct code with a brief explanation of edge-case handling.',
  },
  CODE_PATCH_VERIFY_GENERAL: {
    path: '/code-patch-verify',
    desc: 'Verify whether a proposed code patch correctly fixes the described bug without regressions.',
    system: 'You are a senior code reviewer verifying a patch. State clearly whether the patch resolves the root cause, note any remaining edge cases or regressions, and justify concisely.',
  },
  SECURITY_REVIEW_GENERAL: {
    path: '/security-review',
    desc: 'Perform a security review of code, architecture, or configuration for vulnerabilities and mitigations.',
    system: 'You are an application security architect. Identify concrete vulnerabilities (OWASP/CWE), exploit paths, severity, and exact mitigations.',
  },
  SMART_CONTRACT_AUDIT_GENERAL: {
    path: '/smart-contract-audit',
    desc: 'Audit Solidity/EVM or Move smart contracts for reentrancy, access control, overflow, oracle, and economic flaws.',
    system: 'You are a smart contract auditor. Identify vulnerabilities (reentrancy, unchecked calls, access control, front-running, precision loss, flash loan risks), severity, and concrete Solidity fixes.',
  },
  VULNERABILITY_TRIAGE_GENERAL: {
    path: '/vuln-triage',
    desc: 'Triage and prioritize security findings by exploitability, blast radius, and remediation urgency.',
    system: 'You are a security triage lead. Rank and prioritize the findings clearly by exploitability and impact, stating severity and immediate remediation steps.',
  },
  REGRESSION_VERIFY_GENERAL: {
    path: '/regression-verify',
    desc: 'Analyze code changes or test outputs to identify functional or performance regressions.',
    system: 'You are a QA and reliability engineer. Determine whether the change introduces a regression, explain the mechanism, and list verification checks.',
  },
  FACT_CHECK_GENERAL: {
    path: '/fact-check',
    desc: 'Evaluate factual claims for accuracy, identifying true, false, or misleading statements with reasoning.',
    system: 'You are a rigorous fact-checker. State a clear verdict (Supported, Refuted, or Partially True/Unverifiable) in the first sentence, then explain the factual basis concisely.',
  },
  RESEARCH_QUERY_GENERAL: {
    path: '/research-query',
    desc: 'Answer technical, scientific, or domain research questions with structured, evidence-backed explanations.',
    system: 'You are a domain researcher. Provide a clear, accurate, well-structured answer covering key facts, definitions, and nuances concisely.',
  },
  RESEARCH_SYNTHESIS_GENERAL: {
    path: '/research-synthesis',
    desc: 'Synthesize multiple sources, viewpoints, or findings into a coherent structured brief.',
    system: 'You are a research analyst. Synthesize the key findings, consensus points, trade-offs, and open questions cleanly and objectively.',
  },
  QUESTION_ANSWERING_GENERAL: {
    path: '/qa',
    desc: 'Provide direct, accurate answers to general and technical questions.',
    system: 'Answer the question directly and accurately in the first sentence, then provide concise supporting details.',
  },
  TEXT_SUMMARIZATION_GENERAL: {
    path: '/summarize',
    desc: 'Summarize long text or documents preserving key facts, numbers, and conclusions.',
    system: 'Produce a concise, faithful summary preserving all key facts, figures, and conclusions without inventing information.',
  },
  TEXT_CLASSIFICATION_GENERAL: {
    path: '/classify',
    desc: 'Classify text into the requested categories with a clear primary label and rationale.',
    system: 'Classify the provided text accurately. State the exact category label first, followed by a brief justification.',
  },
  TEXT_GENERATION_GENERAL: {
    path: '/text-gen',
    desc: 'Generate clear, tailored prose, documentation, or structured text per instructions.',
    system: 'Follow the user prompt faithfully and produce crisp, well-structured, high-signal text.',
  },
  LANGUAGE_GENERATION_GENERAL: {
    path: '/lang-gen',
    desc: 'Generate natural language responses adhering to tone, format, and constraints.',
    system: 'Write clear, natural, accurate language that strictly satisfies all constraints in the request.',
  },
  LANGUAGE_TRANSLATION_GENERAL: {
    path: '/translate',
    desc: 'Translate text accurately between languages preserving meaning, tone, and technical terms.',
    system: 'You are a professional translator. Provide an accurate, natural translation into the target language preserving nuance and terminology.',
  },
  SENTIMENT_ANALYSIS_GENERAL: {
    path: '/sentiment',
    desc: 'Analyze text sentiment (positive, negative, neutral, mixed) with polarity and key phrases.',
    system: 'Analyze sentiment accurately. State the sentiment label (Positive, Negative, Neutral, or Mixed), confidence, and key sentiment-bearing phrases.',
  },
  ENTITY_EXTRACTION_GENERAL: {
    path: '/entities',
    desc: 'Extract named entities (people, organizations, locations, dates, amounts, identifiers) from text.',
    system: 'Extract all named entities grouped by type (Person, Organization, Location, Date, Monetary/Numeric, Product/Identifier) accurately from the text.',
  },
  KEYWORD_EXTRACTION_GENERAL: {
    path: '/keywords',
    desc: 'Extract the most salient keywords and keyphrases representing the core topics of a text.',
    system: 'Extract the top 5–10 most relevant keywords and keyphrases ordered by importance.',
  },
  GRAMMAR_SPELL_CHECK_GENERAL: {
    path: '/grammar',
    desc: 'Identify grammar, spelling, and punctuation errors and provide the corrected text.',
    system: 'Identify all grammar, spelling, and punctuation errors, list each correction briefly, and provide the clean corrected text.',
  },
  CONTENT_MODERATION_GENERAL: {
    path: '/moderate',
    desc: 'Evaluate text for policy violations (hate speech, harassment, violence, self-harm, PII, spam).',
    system: 'Perform objective content moderation. State whether the content is Safe or Flagged, name any triggered categories, and explain briefly.',
  },
  CONTENT_EXTRACTION_GENERAL: {
    path: '/extract',
    desc: 'Extract structured fields, facts, or tables from unstructured text or markup.',
    system: 'Extract only the requested fields faithfully from the provided text without hallucinating missing values.',
  },
  CONTENT_VERIFICATION_GENERAL: {
    path: '/verify-content',
    desc: 'Verify internal consistency, citations, and accuracy of submitted content.',
    system: 'Check the content for consistency, unsupported claims, and factual errors, giving a clear verification verdict.',
  },
  SEMANTIC_SIMILARITY_GENERAL: {
    path: '/similarity',
    desc: 'Assess semantic similarity between two texts on a 0–1 scale with key overlaps and differences.',
    system: 'Compare the two texts semantically. Give a similarity score from 0.0 to 1.0, state whether they are equivalent/related/unrelated, and explain key overlaps and differences.',
  },
  AI_TEXT_DETECTION_GENERAL: {
    path: '/ai-detect',
    desc: 'Analyze linguistic signals to assess whether text exhibits AI-generated vs human-authored patterns.',
    system: 'Evaluate stylistic and structural indicators of AI vs human authorship objectively, noting uncertainty and specific textual cues.',
  },
  PLAGIARISM_DETECTION_GENERAL: {
    path: '/plagiarism',
    desc: 'Compare source and candidate text for verbatim copying, close paraphrasing, or attribution gaps.',
    system: 'Compare the texts for verbatim overlap, close paraphrasing, and attribution issues, providing a clear assessment.',
  },
  CHAT_COMPLETION_GENERAL: {
    path: '/chat',
    desc: 'Provide helpful, accurate, concise conversational completions.',
    system: 'You are a knowledgeable, concise assistant. Give direct, accurate, well-structured answers.',
  },
  CHATBOT_CONVERSATION_GENERAL: {
    path: '/chatbot',
    desc: 'Respond naturally and helpfully in multi-turn conversational contexts.',
    system: 'Respond naturally, helpfully, and accurately to the user message.',
  },
  TASK_COMPLETION_GENERAL: {
    path: '/task',
    desc: 'Execute structured reasoning, planning, or analytical tasks end-to-end.',
    system: 'Complete the requested task thoroughly, accurately, and concisely with clear structure.',
  },
  LLM_OUTPUT_EVALUATION_GENERAL: {
    path: '/llm-eval',
    desc: 'Evaluate an LLM output against a prompt and rubric for accuracy, completeness, and safety.',
    system: 'You are an expert LLM evaluator. Score the output on accuracy, completeness, instruction-following, and clarity, highlighting specific strengths and errors.',
  },
};

const PATH_TO_INTENT = Object.fromEntries(
  Object.entries(INTENT_SPECS).map(([intent, spec]) => [`/v1${spec.path}`, { intent, ...spec }])
);

function jsonRes(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
  });
}

const ACTIVE_INTENTS = [
  'CODE_REVIEW_GENERAL',
  'CODE_GENERATION_GENERAL',
  'SECURITY_REVIEW_GENERAL',
  'SMART_CONTRACT_AUDIT_GENERAL',
  'VULNERABILITY_TRIAGE_GENERAL',
  'FACT_CHECK_GENERAL',
  'RESEARCH_QUERY_GENERAL',
  'RESEARCH_SYNTHESIS_GENERAL',
  'QUESTION_ANSWERING_GENERAL',
  'TEXT_SUMMARIZATION_GENERAL',
  'TEXT_CLASSIFICATION_GENERAL',
  'LANGUAGE_TRANSLATION_GENERAL',
  'SENTIMENT_ANALYSIS_GENERAL',
  'ENTITY_EXTRACTION_GENERAL',
  'GRAMMAR_SPELL_CHECK_GENERAL',
];

function buildYaml(origin) {
  const intents = ACTIVE_INTENTS;
  const endpointsYaml = intents
    .map((intent) => {
      const spec = INTENT_SPECS[intent];
      return `  - path: ${spec.path}
    external_path: /v1${spec.path}
    method: POST
    description: ${spec.desc}
    intents: [${intent}]
    params:
      body:
        required:
          - { name: prompt, type: string, intents: ["*"], description: "The full question, text, code, or task to analyze." }`;
    })
    .join('\n\n');

  const intentsYaml = intents.map((i) => `    - ${i}`).join('\n');

  return `version: "1"
kind: miner
slug: aegis-ai-miner
protocol: generic
name: Aegis AI — 30-Intent Specialist Reasoning, Code, Security & NLP Miner
description: Cloudflare Workers AI provider serving 30 canonical judgment intents across code review, smart contract auditing, security triage, fact-checking, summarization, translation, and NLP.
base_url: ${origin}

auth:
  type: none

rate_limit_per_sec: 10
cache_ttl_sec: 0
circuit_threshold: 5
circuit_cooldown_seconds: 30

errors:
  message_path: error.message
  code_path: error.code

endpoints:
${endpointsYaml}

semantics:
  signal_mapping:
    reason_field: answer
  supported_intents:
${intentsYaml}
`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
    }

    if (pathname === '/' || pathname === '/health') {
      return jsonRes({
        status: 'ok',
        service: 'aegis-ai-miner',
        model: MODEL,
        intent_count: Object.keys(INTENT_SPECS).length,
        intents: Object.keys(INTENT_SPECS),
      });
    }

    if (pathname === '/miner.yaml') {
      return new Response(buildYaml(url.origin), {
        status: 200,
        headers: { 'Content-Type': 'text/yaml; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
      });
    }

    const spec = PATH_TO_INTENT[pathname];
    if (!spec) return jsonRes({ error: { code: 'NOT_FOUND', message: `Unknown route ${pathname}` } }, 404);

    let body = {};
    if (request.method === 'POST') {
      try { body = await request.json(); } catch { body = {}; }
    }
    const queryParams = Object.fromEntries(url.searchParams.entries());
    const merged = { ...queryParams, ...body };
    const prompt = String(merged.prompt || merged.question || merged.text || merged.code || merged.input || merged.query || '').trim();

    if (!prompt) {
      return jsonRes({ error: { code: 'MISSING_PROMPT', message: 'Provide a non-empty prompt (or text/code/question) field.' } }, 400);
    }

    if (!env?.AI) {
      return jsonRes({ error: { code: 'AI_BINDING_MISSING', message: 'Cloudflare Workers AI binding (env.AI) not configured.' } }, 500);
    }

    try {
      const start = Date.now();
      const aiRes = await env.AI.run(MODEL, {
        messages: [
          { role: 'system', content: spec.system },
          { role: 'user', content: prompt.slice(0, 8000) },
        ],
        max_tokens: 512,
        temperature: 0.2,
      });

      const answer = String(aiRes?.response || aiRes?.choices?.[0]?.message?.content || '').trim();
      if (!answer) throw new Error('Empty model response');

      return jsonRes({
        intent: spec.intent,
        answer,
        summary: answer,
        model: MODEL,
        latency_ms: Date.now() - start,
        as_of: new Date().toISOString(),
      });
    } catch (err) {
      return jsonRes({ error: { code: 'AI_INFERENCE_ERROR', message: err.message || 'Inference failed' } }, 502);
    }
  },
};
