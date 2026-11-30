// What opens when you click something in the studio: Projects / Experience / Contact (papers on the board),
// About (flip calendar), Skills (the monitor's desktop).
// Facts come from the same sources as the main page: content.js projects and Akhil's resume.
import { projects } from '../content.js';
import { SKILLS } from './desk.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const link = ([label, url], ghost) => `<a class="${ghost ? 'ghost' : ''}" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const cap = (s) => (s.charAt(0) + s.slice(1).toLowerCase()).replace(/\b(ai|rag|mcp|llama)\b/g, (w) => w.toUpperCase()); // keep acronyms

function project(p, i) {
  const impact = (p.impact || []).map((m) => `<div><b>${m.before}→${m.after}${esc(m.unit)}</b><span>${esc(cap(m.label))}</span></div>`)
    .concat((p.stats || []).map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(cap(l))}</span></div>`)).join('');
  return `<details class="project"${i === 0 ? ' open' : ''}>
    <summary><i class="dot" style="background:${esc(p.color)}"></i><span class="pt">${esc(p.title)}</span><span class="pn">${esc(cap(p.role))}</span>
      <span class="pg">${esc(p.blurb)}</span></summary>
    <div class="more">
      ${impact ? `<div class="impact">${impact}</div>` : ''}
      <p>${esc(p.context)}</p>
      <ul>${p.built.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      <ul class="chips">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      ${p.links.length ? `<div class="links">${p.links.map((l, k) => link(l, k > 0)).join('')}</div>` : ''}
      ${p.linkNote ? `<p class="note">${esc(p.linkNote)}</p>` : ''}
    </div>
  </details>`;
}

export const SECTIONS = {
  work: {
    tag: 'Projects · case studies',
    html: () => `<p class="eyebrow">Selected work</p><h2 id="panel-title">Production AI, measured.</h2>
      <p class="lede">Retrieval, agents and tooling for an enterprise data platform, plus two projects of my own. Open one for the case study.</p>
      ${projects.map(project).join('')}`,
  },
  about: {
    tag: 'About Akhil',
    html: () => `<p class="eyebrow">About</p><h2 id="panel-title">I build agentic AI and RAG systems for production.</h2>
      <p class="lede">Retrieval that finds the right answer, agents that cite their sources, and evaluation that measures both. Currently an AI Software Engineer intern at Productsquads, working on Praveg.ai.</p>
      <dl class="facts">
        <div><dt>Focus</dt><dd>Agents · RAG · MCP</dd></div>
        <div><dt>Based in</dt><dd>Ahmedabad, India</dd></div>
        <div><dt>RAG answer accuracy</dt><dd>87%, up from 56%</dd></div>
        <div><dt>Agent groundedness</dt><dd>90%, up from 45%</dd></div>
      </dl>
      <h3>Problem solving</h3>
      <p class="lede" style="margin:0">LeetCode 1688 with 500+ problems solved, CodeChef 3-star, HackerRank 6-star in problem solving.</p>
      <p class="note">Click the calendar to flip through the pages.</p>`,
  },
  experience: {
    tag: 'Experience + education',
    html: () => `<p class="eyebrow">Experience</p><h2 id="panel-title">Where I've worked and studied.</h2>
      <ul class="rows">
        <li><span>AI Software Engineer Intern · Productsquads</span><span>Jul 2026 — now</span>
          <small>Agentic AI and RAG on Praveg.ai, a multi-tenant enterprise data platform: retrieval, grounded agents, MCP tooling, RBAC and multi-tenancy across 350+ endpoints. Ahmedabad, on-site.</small></li>
        <li><span>B.Tech, Computer Science &amp; Engineering · Parul University</span><span>2023 — 2027</span><small>Vadodara · CGPA 8.2 / 10</small></li>
        <li><span>Machine Learning + Deep Learning Specializations</span><span>DeepLearning.AI</span></li>
        <li><span>Data Science / Data Analytics Professional Certificates</span><span>IBM · Google</span></li>
      </ul>
      <h3>Highlights</h3>
      <div class="impact"><div><b>56→87%</b><span>RAG answer accuracy</span></div><div><b>45→90%</b><span>Agent groundedness</span></div></div>`,
  },
  skills: {
    tag: 'Skills · the toolkit',
    html: () => `<p class="eyebrow">Skills</p><h2 id="panel-title">The toolkit.</h2>
      <p class="lede">What I build production AI with, from retrieval and agents to the services and cloud they run on.</p>
      <ul class="logos">${SKILLS.map(([name, icon, color, letters]) => `<li>${icon
        ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#${icon.hex}" d="${icon.path}"/></svg>`
        : `<i style="background:${color}">${letters}</i>`}<span>${esc(name)}</span></li>`).join('')}</ul>
      ${[['GenAI', 'LangGraph · LangChain · LlamaIndex · MCP · Composio · LiteLLM · hybrid search · reranking · LLM evaluation · Langfuse'],
        ['ML + NLP', 'TensorFlow · Keras · scikit-learn · Hugging Face Transformers · SentenceTransformers · Pandas · NumPy'],
        ['Backend', 'FastAPI · Pydantic · SQLAlchemy · REST/SSE · JWT · OAuth2 · SAML SSO · RBAC · multi-tenancy'],
        ['Data + cloud', 'PostgreSQL · MongoDB · Redis · Qdrant · FAISS · Neo4j · AWS (Lambda, ECS, S3, SQS, Step Functions) · Docker · GitHub Actions'],
        ['Languages + frontend', 'Python · TypeScript · SQL · C++ · React · Next.js · Tailwind CSS · Streamlit']]
        .map(([h, t]) => `<h3>${h}</h3><p class="lede" style="margin:0">${t}</p>`).join('')}`,
  },
  contact: {
    tag: 'Get in touch',
    html: () => `<p class="eyebrow">Contact</p><h2 id="panel-title">Let's talk.</h2>
      <p class="lede">Email is the best way to reach me. My code and profiles are linked below.</p>
      <a class="mail" href="mailto:akhilsaurabh65@gmail.com">akhilsaurabh65@gmail.com</a>
      <div class="links">
        ${link(['LinkedIn', 'https://www.linkedin.com/in/akhil-saurabh-1b025b333/'])}
        ${link(['GitHub', 'https://github.com/AKHIL-SAURABH'], true)}
        ${link(['LeetCode', 'https://leetcode.com/u/DATACODER_PY/'], true)}
      </div>
      <h3>Location</h3>
      <p class="lede" style="margin:0">Ahmedabad, Gujarat, India · IST (UTC+5:30)</p>`,
  },
};
