#!/usr/bin/env python3
"""Books and papers across tech categories.

Rotates through the category folders, queries arXiv for recent
open-access papers in those areas, and downloads the PDFs that are
not already in the repo. Only open-access sources are fetched.
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_PDF_BYTES = 500 * 1024 * 1024  # no skipping on size
USER_AGENT = "books/1.0"

# Repo folders -> arXiv search phrases (surveys/reviews preferred, they
# read most like book chapters). Covers every sector of tech: the original
# security/systems folders plus AI, data, cloud, mobile, web, games,
# blockchain, IoT, robotics, quantum, and more. New folders are created
# when a category is picked.
CATEGORIES: dict[str, list[str]] = {
    "ai-ml": ["machine learning survey", "deep learning survey"],
    "ai-security": ["adversarial machine learning survey", "large language model security survey"],
    "api-security": ["api security survey", "web api vulnerabilities survey"],
    "augmented-reality": ["augmented reality survey", "mixed reality survey"],
    "big-data": ["big data survey", "data streaming survey"],
    "bioinformatics": ["bioinformatics survey", "computational biology survey"],
    "blockchain": ["blockchain survey", "smart contract security survey"],
    "blue-team": ["intrusion detection survey", "cyber threat intelligence survey"],
    "cloud-computing": ["cloud computing survey", "serverless computing survey"],
    "cloud-security": ["cloud security survey", "kubernetes security survey"],
    "compilers": ["compiler optimization survey", "compiler survey"],
    "computer-science": ["data structures survey", "algorithms survey"],
    "computer-vision": ["computer vision survey", "image recognition survey"],
    "cryptography": ["applied cryptography survey", "post quantum cryptography survey"],
    "data-science": ["data science survey", "data mining survey"],
    "databases": ["database systems survey", "vector database survey"],
    "devsecops": ["software supply chain security survey", "container security survey"],
    "digital-forensics": ["digital forensics survey", "memory forensics survey"],
    "distributed-systems": ["distributed systems survey", "distributed consensus survey"],
    "edge-computing": ["edge computing survey", "fog computing survey"],
    "embedded-systems": ["embedded systems survey", "real time systems survey"],
    "firmware": ["firmware security survey", "firmware analysis survey"],
    "game-development": ["video games survey", "procedural content generation"],
    "graphics": ["computer graphics survey", "rendering survey"],
    "hardware": ["hardware security survey", "side channel attacks survey"],
    "human-computer-interaction": ["human computer interaction survey", "user experience survey"],
    "internet-of-things": ["internet of things survey", "iot security survey"],
    "linux": ["linux kernel security", "operating system kernel survey"],
    "malware-analysis": ["malware detection survey", "ransomware survey"],
    "math": ["graph theory survey", "probability theory survey"],
    "mobile-development": ["mobile applications survey", "android applications survey"],
    "natural-language-processing": ["natural language processing survey", "large language models survey"],
    "networking": ["network security survey", "network protocol fuzzing survey"],
    "papers": ["distributed consensus survey", "classic computer science papers"],
    "pentesting": ["penetration testing survey", "red teaming survey"],
    "privacy": ["privacy enhancing technologies survey", "differential privacy survey"],
    "programming": ["programming languages survey", "software programming survey"],
    "quantum-computing": ["quantum computing survey", "quantum algorithms survey"],
    "reversing": ["binary analysis survey", "reverse engineering survey"],
    "robotics": ["robotics survey", "autonomous robots survey"],
    "security": ["computer security survey", "cybersecurity survey"],
    "site-reliability": ["site reliability engineering", "software reliability survey"],
    "software-engineering": ["software engineering survey", "software testing survey"],
    "systems": ["operating systems survey", "memory management survey"],
    "virtual-reality": ["virtual reality survey", "immersive technology survey"],
    "web-development": ["web application development survey", "web technologies survey"],
    "web-security": ["web application security survey", "cross site scripting survey"],
    "ai-agents": ["ai agents survey", "multi agent systems survey"],
    "data-engineering": ["data engineering survey", "data pipelines survey"],
    "devops": ["devops survey", "continuous integration survey"],
    "mlops": ["machine learning operations survey", "mlops survey"],
    "information-retrieval": ["information retrieval survey", "search engines survey"],
    "signal-processing": ["signal processing survey", "digital signal processing survey"],
    "control-systems": ["control systems survey", "feedback control survey"],
    "electronics": ["electronics survey", "circuit design survey"],
    "telecommunications": ["telecommunications survey", "5g networks survey"],
    "health-informatics": ["health informatics survey", "medical imaging survey"],
    "fintech": ["fintech survey", "digital payments survey"],
    "smart-cities": ["smart cities survey", "urban computing survey"],
    "space-technology": ["space technology survey", "satellite systems survey"],
    "automotive": ["autonomous vehicles survey", "automotive software survey"],
    "digital-twin": ["digital twin survey", "digital twins survey"],
    "accessibility": ["accessibility technology survey", "assistive technology survey"],
}

ATOM = {"atom": "http://www.w3.org/2005/Atom"}

# Real books first: open-access book PDFs from the authors' own sites.
# (category, filename, url)

# Extra subtopics per category. Every category grows into many topic
# folders, each topic folder holds books/ and papers/<year>/ inside
# it, and new topics/years keep creating deeper folders over time.
EXTRA_TOPICS: dict[str, list[str]] = {
    "ai-ml": ["reinforcement learning survey", "generative models survey", "transformer architectures survey"],
    "ai-security": ["prompt injection survey", "model extraction attacks", "ai red teaming"],
    "api-security": ["oauth security survey", "graphql security", "api rate limiting"],
    "augmented-reality": ["spatial computing survey", "ar tracking survey", "wearable displays survey"],
    "big-data": ["data lakehouse survey", "stream processing survey", "data quality survey"],
    "bioinformatics": ["genome assembly survey", "protein structure prediction", "single cell analysis survey"],
    "blockchain": ["zero knowledge proofs survey", "consensus mechanisms survey", "defi security survey"],
    "blue-team": ["siem survey", "threat hunting survey", "incident response survey"],
    "cloud-computing": ["kubernetes survey", "service mesh survey", "cloud cost optimization"],
    "cloud-security": ["cloud misconfiguration survey", "container security survey", "identity access management survey"],
    "compilers": ["just in time compilation", "program optimization survey", "domain specific languages"],
    "computer-science": ["automata theory", "computational complexity survey", "type theory survey"],
    "computer-vision": ["object detection survey", "image segmentation survey", "video understanding survey"],
    "cryptography": ["homomorphic encryption survey", "lattice cryptography survey", "secure multiparty computation"],
    "data-science": ["feature engineering survey", "time series forecasting survey", "causal inference survey"],
    "databases": ["query optimization survey", "distributed databases survey", "graph databases survey"],
    "devsecops": ["sbom survey", "ci cd security", "secrets management survey"],
    "digital-forensics": ["mobile forensics survey", "network forensics survey", "cloud forensics survey"],
    "distributed-systems": ["raft consensus", "distributed storage survey", "edge caching survey"],
    "edge-computing": ["edge inference survey", "fog computing survey", "edge orchestration"],
    "embedded-systems": ["rtos survey", "embedded linux", "low power design survey"],
    "firmware": ["uefi security", "bootloader security", "iot firmware analysis"],
    "game-development": ["game ai survey", "physics engines survey", "multiplayer networking games"],
    "graphics": ["ray tracing survey", "neural rendering survey", "shader programming"],
    "hardware": ["risc v survey", "fpga design survey", "microarchitecture security"],
    "human-computer-interaction": ["accessibility technology survey", "brain computer interface survey", "tangible interfaces"],
    "internet-of-things": ["iot protocols survey", "smart home security", "industrial iot survey"],
    "linux": ["linux networking stack", "ebpf survey", "linux scheduler"],
    "malware-analysis": ["ransomware analysis", "malware sandboxing survey", "command and control detection"],
    "math": ["linear algebra applications", "numerical methods survey", "information theory"],
    "mobile-development": ["flutter survey", "mobile ui design", "app performance optimization"],
    "natural-language-processing": ["machine translation survey", "text summarization survey", "speech recognition survey"],
    "networking": ["bgp security survey", "dns security survey", "software defined networking"],
    "papers": ["operating systems classic papers", "networking classic papers", "programming languages classic papers"],
    "pentesting": ["active directory attacks", "privilege escalation survey", "web shell detection"],
    "privacy": ["federated learning privacy", "anonymous communication survey", "data anonymization survey"],
    "programming": ["rust programming survey", "functional programming survey", "concurrent programming survey"],
    "quantum-computing": ["quantum error correction survey", "quantum cryptography survey", "variational quantum algorithms"],
    "reversing": ["decompilation survey", "binary instrumentation", "anti debugging techniques"],
    "robotics": ["slam survey", "robot manipulation survey", "autonomous vehicles survey"],
    "security": ["zero trust architecture survey", "ransomware defense survey", "security operations survey"],
    "site-reliability": ["observability survey", "chaos engineering survey", "incident management"],
    "software-engineering": ["code review survey", "technical debt survey", "microservices survey"],
    "systems": ["virtualization survey", "file systems survey", "memory hierarchy survey"],
    "virtual-reality": ["vr interaction survey", "metaverse survey", "haptics survey"],
    "web-development": ["frontend frameworks survey", "web performance survey", "progressive web apps"],
    "web-security": ["sql injection survey", "csrf protection", "browser security survey"],
}
for _cat, _topics in EXTRA_TOPICS.items():
    CATEGORIES.setdefault(_cat, []).extend(_topics)

BOOKS: list[tuple[str, str, str]] = [
    ("ai-ml", "understanding-machine-learning-shalev-shwartz-ben-david.pdf",
     "https://smlbook.org/book/sml-book-draftlatest.pdf"),
]



# Folder taxonomy: category -> topic folder -> search phrases.
# Structure: <category>/<topic>/papers/ and <category>/<topic>/books/,
# with category-level books/ and papers/ for anything general.
# Topics are the subgroups (e.g. types of bugs in web-security);
# add a topic here and its folders appear on the next run.
TOPICS: dict[str, dict[str, list[str]]] = {
    "web-security": {
        "xss": ["cross site scripting survey", "xss detection"],
        "sql-injection": ["sql injection survey", "sql injection detection"],
        "csrf": ["csrf protection", "cross site request forgery"],
        "ssrf": ["server side request forgery"],
        "authentication": ["web authentication security", "session management security"],
        "file-upload": ["file upload vulnerabilities"],
        "deserialization": ["insecure deserialization"],
        "api-attacks": ["web api vulnerabilities survey"],
    },
    "pentesting": {
        "active-directory": ["active directory attacks"],
        "privilege-escalation": ["privilege escalation survey"],
        "red-teaming": ["red teaming survey"],
        "recon": ["penetration testing survey"],
        "web-shells": ["web shell detection"],
    },
    "malware-analysis": {
        "ransomware": ["ransomware survey", "ransomware analysis"],
        "sandboxing": ["malware sandboxing survey"],
        "c2-detection": ["command and control detection"],
        "detection": ["malware detection survey"],
    },
    "reversing": {
        "decompilation": ["decompilation survey"],
        "instrumentation": ["binary instrumentation"],
        "anti-debugging": ["anti debugging techniques"],
        "binary-analysis": ["binary analysis survey", "reverse engineering survey"],
    },
    "linux": {
        "kernel": ["linux kernel security", "linux scheduler"],
        "networking": ["linux networking stack"],
        "ebpf": ["ebpf survey"],
        "systems": ["operating system kernel survey"],
    },
    "networking": {
        "bgp": ["bgp security survey"],
        "dns": ["dns security survey"],
        "sdn": ["software defined networking"],
        "protocol-fuzzing": ["network protocol fuzzing survey"],
        "network-security": ["network security survey"],
    },
    "cryptography": {
        "post-quantum": ["post quantum cryptography survey", "lattice cryptography survey"],
        "homomorphic": ["homomorphic encryption survey"],
        "mpc": ["secure multiparty computation"],
        "applied": ["applied cryptography survey"],
    },
    "ai-security": {
        "adversarial": ["adversarial machine learning survey"],
        "llm-security": ["large language model security survey", "prompt injection survey"],
        "model-extraction": ["model extraction attacks"],
        "red-teaming": ["ai red teaming"],
    },
    "ai-ml": {
        "rag": ["retrieval augmented generation survey", "rag systems survey"],
        "tokenization": ["tokenization survey", "subword tokenization"],
        "transformers": ["transformer architectures survey", "attention mechanisms survey"],
        "llms": ["large language models survey", "llm fine tuning survey"],
        "agents": ["llm agents survey", "autonomous agents survey"],
        "embeddings": ["text embeddings survey", "vector embeddings"],
        "deep-learning": ["deep learning survey"],
        "reinforcement-learning": ["reinforcement learning survey"],
        "generative": ["generative models survey", "diffusion models survey"],
        "machine-learning": ["machine learning survey"],
        "evaluation": ["llm evaluation survey", "benchmarking language models"],
    },
    "programming": {
        "rust": ["rust programming survey"],
        "functional": ["functional programming survey"],
        "concurrency": ["concurrent programming survey"],
        "languages": ["programming languages survey", "software programming survey"],
    },
}


TOPICS["web-development"] = {
    "how-the-web-works": ["how the web works survey", "web architecture survey", "http protocol survey"],
    "html": ["html5 survey", "semantic html tutorial"],
    "css": ["css survey", "responsive web design survey", "css layout tutorial"],
    "javascript": ["javascript survey", "javascript programming tutorial", "ecmascript survey"],
    "typescript": ["typescript survey", "typescript programming tutorial"],
    "frontend": ["frontend frameworks survey", "react survey", "vue angular survey", "web components survey"],
    "backend": ["backend development survey", "node js survey", "server side programming survey"],
    "apis": ["rest api design survey", "graphql survey", "api design best practices"],
    "databases": ["web databases survey", "sql nosql survey"],
    "authentication": ["web authentication survey", "oauth openid survey"],
    "performance": ["web performance survey", "web caching survey", "content delivery networks survey"],
    "testing": ["web application testing survey", "frontend testing survey"],
    "deployment": ["web deployment survey", "continuous deployment web survey"],
    "accessibility": ["web accessibility survey", "inclusive web design survey"],
    "seo": ["search engine optimization survey", "web analytics survey"],
    "pwa": ["progressive web apps survey", "service workers survey"],
    "webassembly": ["webassembly survey", "wasm tutorial"],
    "browsers": ["web browser architecture survey", "browser rendering engine survey"],
    "full-stack": ["full stack development survey", "web application development survey"],
    "security-basics": ["secure web development survey", "owasp survey"],
}
TOPICS["web-security"] = {
    "methodology": ["web application penetration testing survey", "owasp testing guide survey", "bug bounty survey"],
    "recon": ["web reconnaissance survey", "attack surface survey"],
    "xss": ["cross site scripting survey", "xss detection survey", "dom xss survey"],
    "sql-injection": ["sql injection survey", "nosql injection survey"],
    "injection": ["command injection survey", "template injection survey", "ldap injection survey"],
    "csrf": ["csrf protection survey", "cross site request forgery survey"],
    "ssrf": ["server side request forgery survey", "ssrf detection survey"],
    "xxe": ["xml external entity survey", "xxe attacks survey"],
    "authentication": ["web authentication security survey", "session management security survey", "jwt security survey", "oauth security survey"],
    "access-control": ["broken access control survey", "idor survey", "privilege escalation web survey"],
    "file-upload": ["file upload vulnerabilities survey", "unrestricted file upload survey"],
    "deserialization": ["insecure deserialization survey", "deserialization attacks survey"],
    "api-attacks": ["web api vulnerabilities survey", "graphql security survey", "api abuse survey"],
    "race-conditions": ["race condition vulnerabilities survey", "web race conditions survey"],
    "cache-poisoning": ["web cache poisoning survey", "http cache deception survey"],
    "request-smuggling": ["http request smuggling survey", "http desync survey"],
    "websocket": ["websocket security survey", "websocket attacks survey"],
    "cors-csp": ["cors security survey", "content security policy survey"],
    "browser-security": ["browser security survey", "same origin policy survey", "clickjacking survey"],
    "business-logic": ["business logic vulnerabilities survey", "logic flaws web survey"],
    "supply-chain": ["web supply chain security survey", "javascript supply chain survey"],
    "waf-evasion": ["web application firewall survey", "waf evasion survey"],
    "defense": ["secure coding survey", "web application defense survey", "input validation survey"],
}
TOPICS["programming"] = {
    "c": ["c programming survey", "c language tutorial"],
    "cpp": ["c++ programming survey", "modern c++ survey"],
    "python": ["python programming survey", "python tutorial survey"],
    "rust": ["rust programming survey", "rust systems programming survey"],
    "go": ["go programming language survey", "golang survey"],
    "java": ["java programming survey", "jvm survey"],
    "javascript": ["javascript programming survey"],
    "assembly": ["assembly language survey", "x86 assembly tutorial"],
    "functional": ["functional programming survey"],
    "concurrency": ["concurrent programming survey", "parallel programming survey"],
    "compilers": ["compiler design survey", "programming language implementation survey"],
    "data-structures": ["data structures survey", "algorithms survey"],
    "design-patterns": ["software design patterns survey"],
    "debugging": ["debugging techniques survey", "program analysis survey"],
}

DEEP: dict[str, list[str]] = {
 "ai-ml": ["supervised learning","unsupervised learning","neural networks","transformers","llms","rag","agents","diffusion","reinforcement learning","ml evaluation","feature engineering","model compression"],
 "ai-security": ["adversarial examples","prompt injection","model extraction","data poisoning","jailbreaking","ai red teaming","llm guardrails","privacy attacks"],
 "api-security": ["oauth","jwt","graphql security","rate limiting","api abuse","bola","api gateways","api testing"],
 "augmented-reality": ["tracking","slam ar","spatial computing","wearables","ar rendering","hand tracking"],
 "big-data": ["hadoop","spark","stream processing","data lakehouse","data quality","etl"],
 "bioinformatics": ["genome assembly","protein folding","single cell","sequence alignment","drug discovery"],
 "blockchain": ["consensus","smart contracts","defi","zero knowledge","layer2","wallet security","nft"],
 "blue-team": ["siem","threat hunting","incident response","threat intelligence","soc","detection engineering","soar"],
 "cloud-computing": ["kubernetes","serverless","containers","service mesh","cloud architecture","virtualization"],
 "cloud-security": ["iam","misconfiguration","container security","cloud workload protection","cspm","secrets"],
 "compilers": ["lexing parsing","optimization","code generation","jit","llvm","type systems","garbage collection"],
 "computer-science": ["algorithms","data structures","complexity","automata","graph theory","operating concepts","discrete math"],
 "computer-vision": ["object detection","segmentation","face recognition","video understanding","3d vision","ocr"],
 "cryptography": ["symmetric","asymmetric","hashing","post quantum","homomorphic","mpc","zero knowledge","tls"],
 "data-science": ["statistics","data mining","visualization","time series","causal inference","experimentation"],
 "databases": ["sql","nosql","query optimization","transactions","distributed databases","vector databases","indexing"],
 "devsecops": ["sbom","ci cd security","secrets management","sast dast","supply chain","iac security"],
 "digital-forensics": ["disk forensics","memory forensics","mobile forensics","network forensics","cloud forensics","anti forensics"],
 "distributed-systems": ["consensus","raft","distributed storage","replication","sharding","cap theorem","message queues"],
 "edge-computing": ["edge inference","fog computing","edge orchestration","cdn","iot edge"],
 "embedded-systems": ["rtos","embedded linux","microcontrollers","low power","firmware basics","drivers"],
 "firmware": ["uefi","bootloaders","iot firmware","secure boot","firmware extraction"],
 "game-development": ["game engines","game ai","physics","multiplayer","procedural generation","graphics games"],
 "graphics": ["rendering","ray tracing","shaders","gpu","neural rendering","animation"],
 "hardware": ["cpu architecture","risc v","fpga","microarchitecture","side channels","memory hierarchy"],
 "human-computer-interaction": ["ux design","accessibility","brain computer interface","tangible interfaces","usability"],
 "internet-of-things": ["iot protocols","smart home","industrial iot","iot security","sensors","mqtt"],
 "linux": ["kernel","scheduler","ebpf","networking stack","file systems","system calls","containers linux"],
 "malware-analysis": ["ransomware","sandboxing","c2","static analysis","dynamic analysis","obfuscation","rootkits"],
 "math": ["linear algebra","probability","graph theory","number theory","optimization","information theory","calculus"],
 "mobile-development": ["android","ios","flutter","react native","mobile ui","app performance","mobile security"],
 "natural-language-processing": ["transformers nlp","machine translation","summarization","speech recognition","embeddings","tokenization"],
 "networking": ["tcp ip","dns","bgp","sdn","routing","wireless","network security","protocol fuzzing"],
 "pentesting": ["recon","active directory","privilege escalation","red teaming","web shells","wireless pentesting","social engineering","reporting"],
 "privacy": ["differential privacy","federated learning","anonymous communication","data anonymization","privacy law tech"],
 "quantum-computing": ["qubits","quantum algorithms","error correction","quantum cryptography","variational"],
 "reversing": ["decompilation","instrumentation","anti debugging","binary analysis","unpacking","symbolic execution"],
 "robotics": ["slam","manipulation","autonomous vehicles","robot learning","control robotics","drones"],
 "security": ["zero trust","security operations","risk management","identity","endpoint security","ransomware defense"],
 "site-reliability": ["observability","chaos engineering","incident management","slo","capacity planning"],
 "software-engineering": ["code review","testing","microservices","technical debt","agile","architecture patterns","refactoring"],
 "systems": ["operating systems","virtualization","file systems","memory management","concurrency systems","storage"],
 "virtual-reality": ["vr interaction","metaverse","haptics","vr rendering","avatars"],
 "ai-agents": ["agent architectures","multi agent","tool use","planning agents","agent evaluation"],
 "data-engineering": ["pipelines","etl elt","data modeling","orchestration","data quality","streaming"],
 "devops": ["ci cd","infrastructure as code","containers devops","monitoring","gitops"],
 "mlops": ["model serving","experiment tracking","feature stores","ml pipelines","drift detection"],
 "information-retrieval": ["search engines","ranking","recommender systems","vector search","rag retrieval"],
 "signal-processing": ["dsp","filters","fourier","audio processing","image processing"],
 "control-systems": ["feedback control","pid","state space","robot control","industrial control"],
 "electronics": ["circuits","analog","digital logic","pcb","power electronics","embedded electronics"],
 "telecommunications": ["5g","6g","wireless networks","optical networks","satellite comms"],
 "health-informatics": ["medical imaging","ehr","clinical ai","telemedicine","genomics health"],
 "fintech": ["digital payments","banking tech","fraud detection","blockchain finance","regtech"],
 "smart-cities": ["urban computing","traffic systems","smart grid","city sensors"],
 "space-technology": ["satellites","orbital mechanics","space robotics","remote sensing"],
 "automotive": ["autonomous driving","ev systems","automotive software","adas"],
 "digital-twin": ["industrial twins","simulation","predictive maintenance","twin modeling"],
 "accessibility": ["assistive tech","screen readers","inclusive design","accessibility testing"],
}
for _cat, _subs in DEEP.items():
    TOPICS.setdefault(_cat, {})
    for _sub in _subs:
        TOPICS[_cat].setdefault(_sub.lower().replace(' ', '-')[:48],
            [f"{_sub} survey", f"{_sub} tutorial", f"{_sub} handbook"])

PHASES = ["fundamentals", "how it works", "architecture", "tools",
          "best practices", "testing", "security", "performance",
          "advanced", "case studies"]

def topics_for(category: str) -> dict[str, list[str]]:
    """Curated topics + every search phrase + universal phases, so every
    section grows subfolders for each phase of the subject."""
    topics = dict(TOPICS.get(category, {}))
    for phrase in CATEGORIES[category]:
        topics.setdefault(slugify(phrase, 48), [phrase])
    name = category.replace("-", " ")
    for phase in PHASES:
        topics.setdefault(slugify(f"{name} {phase}", 48),
                          [f"{name} {phase} survey", f"{name} {phase} tutorial"])
    return topics


def classify(category: str, filename: str) -> str | None:
    """Pick the topic folder whose keywords appear in the filename."""
    name = filename.lower().replace("_", "-")
    best, best_score = None, 0
    for topic in topics_for(category):
        words = [w for w in topic.split("-") if len(w) > 2]
        score = sum(1 for w in words if w in name)
        if score > best_score:
            best, best_score = topic, score
    return best if best_score else None


def slugify(title: str, limit: int = 70) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug[:limit].rstrip("-") or "paper"


def existing_arxiv_ids() -> set[str]:
    ids: set[str] = set()
    for path in ROOT.rglob("*.pdf"):
        for match in re.findall(r"(\d{4}\.\d{4,5})", path.name):
            ids.add(match)
    return ids


def fetch_candidates(phrase: str, max_results: int = 30) -> list[dict]:
    papers = _arxiv_query(f'all:"{phrase}"', max_results)
    if len(papers) < 5:
        # Exact phrase is too narrow for some categories; loosen to
        # all words required, anywhere in the paper.
        loose = " AND ".join(f"all:{word}" for word in phrase.split())
        seen = {paper["id"] for paper in papers}
        for paper in _arxiv_query(loose, max_results, sort_by="relevance"):
            if paper["id"] not in seen:
                papers.append(paper)
    return papers


def _arxiv_query(search_query: str, max_results: int, sort_by: str = "submittedDate") -> list[dict]:
    query = urllib.parse.urlencode(
        {
            "search_query": search_query,
            "start": 0,
            "max_results": max_results,
            "sortBy": sort_by,
            "sortOrder": "descending",
        }
    )
    url = f"https://export.arxiv.org/api/query?{query}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        xml_bytes = response.read()
    return parse_atom(xml_bytes)


def parse_atom(xml_bytes: bytes) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    papers = []
    for entry in root.findall("atom:entry", ATOM):
        id_text = (entry.findtext("atom:id", default="", namespaces=ATOM) or "").strip()
        arxiv_id = id_text.rstrip("/").split("/")[-1]
        arxiv_id = re.sub(r"v\d+$", "", arxiv_id)
        title = re.sub(
            r"\s+", " ", entry.findtext("atom:title", default="", namespaces=ATOM) or ""
        ).strip()
        pdf_url = ""
        for link in entry.findall("atom:link", ATOM):
            if link.get("title") == "pdf" or link.get("type") == "application/pdf":
                pdf_url = link.get("href", "")
                break
        summary = re.sub(
            r"\s+", " ", entry.findtext("atom:summary", default="", namespaces=ATOM) or ""
        ).strip()
        published = (entry.findtext("atom:published", default="", namespaces=ATOM) or "")[:4]
        authors = entry.findall("atom:author", ATOM)
        comment = ""
        for child in entry:
            if child.tag.endswith("}comment"):
                comment = (child.text or "").strip()
        if arxiv_id and title and pdf_url:
            papers.append(
                {
                    "id": arxiv_id,
                    "title": title,
                    "summary": summary,
                    "year": int(published) if published.isdigit() else 0,
                    "authors": len(authors),
                    "comment": comment,
                    "pdf_url": pdf_url.replace("http://", "https://", 1),
                    "abs_url": f"https://arxiv.org/abs/{arxiv_id}",
                }
            )
    return papers


QUALITY_WORDS = ("survey", "review", "tutorial", "overview", "handbook",
                 "guide", "introduction", "advances", "state of the art",
                 "comprehensive", "systematic", "taxonomy", "benchmark")
JUNK_WORDS = ("erratum", "corrigendum", "withdrawn", "retraction",
              "comment on", "reply to", "addendum")


def score_paper(paper: dict, phrase: str) -> float:
    """Rate a candidate 0-10. Only good, relevant, substantial work passes."""
    title = paper["title"].lower()
    summary = paper.get("summary", "").lower()
    if any(junk in title for junk in JUNK_WORDS):
        return 0.0
    if len(paper["title"]) < 20 or len(summary) < 300:
        return 0.0
    score = 0.0
    words = [w for w in phrase.lower().split() if len(w) > 2]
    if words:
        in_title = sum(1 for w in words if w in title) / len(words)
        in_summary = sum(1 for w in words if w in summary) / len(words)
        score += 3.5 * in_title + 1.5 * in_summary
    if any(word in title for word in QUALITY_WORDS):
        score += 2.0
    year = paper.get("year", 0)
    if year >= 2023:
        score += 1.5
    elif year >= 2020:
        score += 1.0
    elif year >= 2015:
        score += 0.5
    if len(summary) >= 900:
        score += 1.0
    elif len(summary) >= 600:
        score += 0.5
    if paper.get("authors", 0) >= 3:
        score += 0.5
    comment = paper.get("comment", "").lower()
    pages = re.search(r"(\d+)\s*pages", comment)
    if pages and int(pages.group(1)) >= 15:
        score += 0.5
    if any(v in comment for v in ("accepted", "published", "journal", "conference", "proceedings")):
        score += 0.5
    return round(min(score, 10.0), 1)


MIN_SCORE = 0.0  # no skipping: take everything


def download_pdf(url: str, dest: Path) -> bool:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=120) as response:
        data = response.read(MAX_PDF_BYTES + 1)
    if len(data) > MAX_PDF_BYTES:
        print(f"skip (over {MAX_PDF_BYTES // (1024 * 1024)} MB): {url}")
        return False
    if not data.startswith(b"%PDF"):
        print(f"skip (not a PDF): {url}")
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return True


def todays_categories(day: dt.date, count: int, slot: int = 0, slots_per_day: int = 2) -> list[str]:
    """Rotate categories so morning/evening runs cover different sectors."""
    names = sorted(CATEGORIES)
    start = (day.toordinal() * count * slots_per_day + slot * count) % len(names)
    return [names[(start + i) % len(names)] for i in range(count)]



ARXIV_ID = re.compile(r"(\d{2})(\d{2})\.\d{4,5}")
SKIP_TOP = {"scripts", "src", "public", "node_modules"}


def paper_year(arxiv_id: str) -> str:
    match = ARXIV_ID.fullmatch(arxiv_id) or ARXIV_ID.search(arxiv_id)
    return f"20{match.group(1)}" if match else "misc"


def paper_dest(category: str, arxiv_id: str, filename: str,
               topic: str | None = None) -> Path:
    """<category>/<topic>/<file>; general papers sit directly
    in the category folder, no extra folder."""
    if topic:
        return ROOT / category / topic / "papers" / filename
    return ROOT / category / "papers" / filename


def book_dest(category: str, filename: str, topic: str | None = None) -> Path:
    """<category>/<topic>/<file>; general books sit directly
    in the category folder, no extra folder."""
    if topic:
        return ROOT / category / topic / filename
    return ROOT / category / filename


def reorganize(dry_run: bool = False) -> int:
    """Sort every PDF into <category>/<topic>/ directly (no books/ or papers/ folders anywhere).

    Topic is picked by keywords in the filename; anything that does
    not match a topic stays in the category-level books/ or papers/.
    """
    moved = 0
    for top in sorted(ROOT.iterdir()):
        if not top.is_dir() or top.name in SKIP_TOP or top.name.startswith("."):
            continue
        for path in sorted(top.rglob("*.pdf")):
            name = path.name.lower()
            book_words = ("survey", "tutorial", "review", "handbook", "overview",
                          "guide", "introduction", "comprehensive", "advances",
                          "fundamentals", "principles", "textbook", "primer", "essentials",
                          "comprehensiv", "surve", "tutoria", "handboo", "overvie", "introduc")
            if any(w in name for w in book_words) or any(
                any(w in part.lower() for w in book_words)
                for part in path.parts if part != "papers"
            ):
                kind = "books"
            elif "papers" in path.parts:
                kind = "papers"
            else:
                kind = "papers" if ARXIV_ID.search(path.name) else "books"
            topic = classify(top.name, path.name)
            if kind == "papers":
                dest = (top / topic / "papers" / path.name) if topic else (top / "papers" / path.name)
            else:
                dest = (top / topic / path.name) if topic else (top / path.name)
            if path == dest or dest.exists():
                continue
            print(f"{'[dry-run] move' if dry_run else 'move'} "
                  f"{path.relative_to(ROOT)} -> {dest.relative_to(ROOT)}")
            if not dry_run:
                dest.parent.mkdir(parents=True, exist_ok=True)
                path.rename(dest)
            moved += 1
    if moved:
        print(f"reorganized {moved} file(s) into topic folders")
    return moved


def cleanup() -> None:
    """Remove placeholder markdown and the previous script name."""
    for name in ("DAILY-LOG.md", "INDEX.md"):
        path = ROOT / name
        if path.exists():
            path.unlink()
    for category in CATEGORIES:
        readme = ROOT / category / "README.md"
        if readme.exists():
            readme.unlink()
    old = ROOT / "scripts" / "add_daily_books.py"
    if old.exists() and old.resolve() != Path(__file__).resolve():
        old.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories-per-run", type=int, default=13)
    parser.add_argument("--per-category", type=int, default=2)
    parser.add_argument("--slot", type=int, default=0, help="0 = morning run, 1 = evening run")
    parser.add_argument("--date", default=None, help="YYYY-MM-DD, defaults to today (UTC)")
    parser.add_argument("--dry-run", action="store_true", help="list picks, download nothing")
    args = parser.parse_args()

    day = dt.date.fromisoformat(args.date) if args.date else dt.datetime.now(dt.timezone.utc).date()
    counts = {c: len(list((ROOT / c).rglob("*.pdf"))) if (ROOT / c).exists() else 0
              for c in CATEGORIES}
    categories = sorted(CATEGORIES, key=lambda c: counts[c])[:args.categories_per_run]
    print("emptiest first:", {c: counts[c] for c in categories})
    if not args.dry_run:
        cleanup()
    reorganize(dry_run=args.dry_run)
    known_ids = existing_arxiv_ids()
    added: list[tuple[str, dict, Path]] = []
    total_target = args.categories_per_run * args.per_category
    paper_budget = 0  # books only: everything lands as a book, no papers/
    papers_added = 0
    books_added = 0
    print(f"target {total_target}: about {total_target - paper_budget} books, {paper_budget} papers")

    print(f"{day.isoformat()} categories: {', '.join(categories)}")
    for category in categories:
        picked = 0
        for book_category, filename, url in BOOKS:
            if book_category != category or picked >= args.per_category:
                continue
            dest = book_dest(category, filename)
            if dest.exists():
                continue
            if args.dry_run:
                print(f"[dry-run] {category}: {filename}")
                picked += 1
                continue
            try:
                ok = download_pdf(url, dest)
            except Exception as exc:
                print(f"warning: download failed for {filename}: {exc}")
                ok = False
            if ok:
                print(f"added book {category}/{filename}")
                added.append((category, {"title": filename, "id": filename, "abs_url": url}, dest))
                books_added += 1
                picked += 1
        topic_items = list(topics_for(category).items())
        start = (day.toordinal() * 2 + args.slot) % len(topic_items)
        topic_items = topic_items[start:] + topic_items[:start]
        for topic, phrases in topic_items:
            picked_before_topic = picked
            for phrase in phrases:
                if picked >= args.per_category or picked > picked_before_topic:
                    break
                try:
                    candidates = fetch_candidates(phrase)
                except Exception as exc:  # keep the batch going if one query fails
                    print(f"warning: arXiv query failed for {category!r} ({phrase!r}): {exc}")
                    continue
                time.sleep(3)  # be polite to the arXiv API
                rated = sorted(
                    ((score_paper(paper, phrase), paper) for paper in candidates),
                    key=lambda item: item[0], reverse=True,
                )
                for score, paper in rated:
                    if score < MIN_SCORE:
                        print(f"skip (rated {score}/10): {paper['title']}")
                        continue
                    if picked >= args.per_category or picked > picked_before_topic:
                        break
                    if paper["id"] in known_ids:
                        continue
                    filename = f"{slugify(paper['title'])}-{paper['id']}.pdf"
                    is_book = True  # books only
                    if not is_book and papers_added >= paper_budget:
                        continue
                    dest = (book_dest(category, filename, topic=topic) if is_book
                            else paper_dest(category, paper["id"], filename, topic=topic))
                    if dest.exists():
                        known_ids.add(paper["id"])
                        continue
                    if args.dry_run:
                        print(f"[dry-run] {category} [{score}/10]: {paper['title']} ({paper['id']})")
                        known_ids.add(paper["id"])
                        picked += 1
                        continue
                    try:
                        ok = download_pdf(paper["pdf_url"], dest)
                    except Exception as exc:
                        print(f"warning: download failed for {paper['id']}: {exc}")
                        ok = False
                    time.sleep(1)
                    if ok:
                        kind = "book" if is_book else "paper"
                        print(f"added {kind} [{score}/10] {dest.relative_to(ROOT)}")
                        known_ids.add(paper["id"])
                        added.append((category, paper, dest))
                        if is_book:
                            books_added += 1
                        else:
                            papers_added += 1
                        picked += 1
        # Fill the quota: broader phrases, new subfolders created as needed
        for phrase in (f"{category.replace('-', ' ')} survey",
                       f"{category.replace('-', ' ')} review",
                       f"{category.replace('-', ' ')} tutorial"):
            if picked >= args.per_category:
                break
            try:
                candidates = fetch_candidates(phrase)
            except Exception as exc:
                print(f"warning: arXiv query failed for {category!r} ({phrase!r}): {exc}")
                continue
            time.sleep(3)
            rated = sorted(((score_paper(paper, phrase), paper) for paper in candidates),
                           key=lambda item: item[0], reverse=True)
            for score, paper in rated:
                if picked >= args.per_category or paper["id"] in known_ids:
                    continue
                filename = f"{slugify(paper['title'])}-{paper['id']}.pdf"
                topic = slugify(phrase)
                dest = book_dest(category, filename, topic=topic)
                if dest.exists():
                    known_ids.add(paper["id"]); continue
                if args.dry_run:
                    print(f"[dry-run] {category} [{score}/10]: {paper['title']}")
                    known_ids.add(paper["id"]); picked += 1; continue
                try:
                    ok = download_pdf(paper["pdf_url"], dest)
                except Exception as exc:
                    print(f"warning: download failed for {paper['id']}: {exc}"); ok = False
                time.sleep(1)
                if ok:
                    print(f"added book [{score}/10] {dest.relative_to(ROOT)}")
                    known_ids.add(paper["id"])
                    added.append((category, paper, dest)); books_added += 1; picked += 1
        if picked == 0:
            print(f"warning: nothing new found for {category}")

    print(f"done: {len(added)} file(s) added ({books_added} books, {papers_added} papers)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
