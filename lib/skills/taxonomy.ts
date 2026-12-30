import { Skill, SkillCategory } from "@/lib/types/domain";

/**
 * Canonical Skill Taxonomy (90 skills across all 9 PRD categories).
 * PRD 4.1: "Start with 80-150 canonical skills: Programming, Data/AI, Cloud/DevOps,
 * Cybersecurity, Design, Domain Knowledge, Communication, Leadership and Professional Skills."
 */
export const CANONICAL_SKILLS: Skill[] = [
  // 1. Programming (14)
  { id: "PROG_PYTHON", canonicalName: "Python", category: "Programming", synonyms: ["python", "python3", "py"] },
  { id: "WEB_JS", canonicalName: "JavaScript", category: "Programming", synonyms: ["js", "javascript", "ecmascript", "es6"] },
  { id: "WEB_TS", canonicalName: "TypeScript", category: "Programming", synonyms: ["ts", "typescript"], parentId: "WEB_JS" },
  { id: "WEB_REACT", canonicalName: "React", category: "Programming", synonyms: ["react", "react.js", "reactjs"], parentId: "WEB_JS" },
  { id: "WEB_NEXTJS", canonicalName: "Next.js", category: "Programming", synonyms: ["nextjs", "next.js", "next"], parentId: "WEB_REACT" },
  { id: "WEB_NODE", canonicalName: "Node.js", category: "Programming", synonyms: ["node", "nodejs", "node.js", "express"], parentId: "WEB_JS" },
  { id: "WEB_HTML_CSS", canonicalName: "HTML & CSS", category: "Programming", synonyms: ["html", "css", "tailwind", "tailwindcss", "html5", "css3"] },
  { id: "PROG_JAVA", canonicalName: "Java", category: "Programming", synonyms: ["java", "spring", "spring boot"] },
  { id: "PROG_CPP", canonicalName: "C++", category: "Programming", synonyms: ["c++", "cpp"] },
  { id: "PROG_SQL", canonicalName: "SQL", category: "Programming", synonyms: ["sql", "postgres", "postgresql", "mysql", "sqlite"] },
  { id: "API_REST", canonicalName: "REST API Design", category: "Programming", synonyms: ["rest", "restful", "rest api", "http apis", "openapi"] },
  { id: "API_GRAPHQL", canonicalName: "GraphQL", category: "Programming", synonyms: ["graphql", "gql"] },
  { id: "TEST_AUTO", canonicalName: "Automated Testing", category: "Programming", synonyms: ["unit testing", "vitest", "jest", "playwright", "pytest", "qa automation"] },
  { id: "SYS_GIT", canonicalName: "Git & Version Control", category: "Programming", synonyms: ["git", "github", "gitlab", "version control"] },

  // 2. Data/AI (14)
  { id: "DATA_STATS", canonicalName: "Statistics & Probability", category: "Data/AI", synonyms: ["statistics", "stats", "probability", "biostatistics", "hypothesis testing"] },
  { id: "DATA_PANDAS", canonicalName: "Pandas & NumPy", category: "Data/AI", synonyms: ["pandas", "numpy", "dataframes", "data wrangling"], parentId: "PROG_PYTHON" },
  { id: "DATA_VIZ", canonicalName: "Data Visualization", category: "Data/AI", synonyms: ["data visualization", "power bi", "tableau", "matplotlib", "seaborn", "charts"] },
  { id: "DATA_EXCEL", canonicalName: "Spreadsheet Modeling", category: "Data/AI", synonyms: ["excel", "google sheets", "pivot tables", "spreadsheets"] },
  { id: "DATA_ETL", canonicalName: "ETL & Data Pipelines", category: "Data/AI", synonyms: ["etl", "elt", "data pipeline", "airflow", "dbt"] },
  { id: "AI_ML", canonicalName: "Machine Learning", category: "Data/AI", synonyms: ["ml", "machine learning", "scikit-learn", "sklearn", "predictive modeling"], parentId: "DATA_STATS" },
  { id: "AI_DL", canonicalName: "Deep Learning", category: "Data/AI", synonyms: ["deep learning", "neural networks", "pytorch", "tensorflow"], parentId: "AI_ML" },
  { id: "AI_NLP", canonicalName: "Natural Language Processing", category: "Data/AI", synonyms: ["nlp", "text mining", "named entity recognition", "llm", "llms"], parentId: "AI_ML" },
  { id: "AI_PROMPT", canonicalName: "Prompt Engineering & AI Integration", category: "Data/AI", synonyms: ["prompt engineering", "gemini api", "structured output", "rag"] },
  { id: "AI_EVAL", canonicalName: "Model Evaluation & Metrics", category: "Data/AI", synonyms: ["model evaluation", "precision recall", "cross validation", "a/b testing"], parentId: "AI_ML" },
  { id: "DATA_WAREHOUSE", canonicalName: "Data Warehousing", category: "Data/AI", synonyms: ["data warehouse", "bigquery", "snowflake", "olap"], parentId: "PROG_SQL" },
  { id: "DATA_R", canonicalName: "R Programming", category: "Data/AI", synonyms: ["r", "r programming", "rstudio", "ggplot2"] },
  { id: "AI_CV", canonicalName: "Computer Vision", category: "Data/AI", synonyms: ["computer vision", "opencv", "image classification"], parentId: "AI_DL" },
  { id: "DATA_CLEANING", canonicalName: "Data Quality & Cleaning", category: "Data/AI", synonyms: ["data cleaning", "data quality", "deduplication", "schema validation"] },

  // 3. Cloud/DevOps (10)
  { id: "CLOUD_DOCKER", canonicalName: "Docker & Containers", category: "Cloud/DevOps", synonyms: ["docker", "containers", "dockerfile"] },
  { id: "CLOUD_K8S", canonicalName: "Kubernetes", category: "Cloud/DevOps", synonyms: ["kubernetes", "k8s"], parentId: "CLOUD_DOCKER" },
  { id: "CLOUD_AWS", canonicalName: "AWS Cloud Fundamentals", category: "Cloud/DevOps", synonyms: ["aws", "amazon web services", "ec2", "s3"] },
  { id: "CLOUD_GCP", canonicalName: "Google Cloud Platform", category: "Cloud/DevOps", synonyms: ["gcp", "google cloud", "cloud run"] },
  { id: "CLOUD_SUPABASE", canonicalName: "Supabase & BaaS", category: "Cloud/DevOps", synonyms: ["supabase", "edge functions", "postgres rls", "firebase"] },
  { id: "CLOUD_VERCEL", canonicalName: "Vercel & Serverless Deployment", category: "Cloud/DevOps", synonyms: ["vercel", "serverless", "edge deployment"] },
  { id: "DEVOPS_CICD", canonicalName: "CI/CD Pipelines", category: "Cloud/DevOps", synonyms: ["ci/cd", "github actions", "continuous integration", "continuous deployment"] },
  { id: "DEVOPS_LINUX", canonicalName: "Linux & Shell Scripting", category: "Cloud/DevOps", synonyms: ["linux", "bash", "shell scripting", "ubuntu"] },
  { id: "DEVOPS_OBS", canonicalName: "Monitoring & Observability", category: "Cloud/DevOps", synonyms: ["logging", "monitoring", "observability", "telemetry"] },
  { id: "DEVOPS_IAC", canonicalName: "Infrastructure as Code", category: "Cloud/DevOps", synonyms: ["terraform", "iac", "pulumi"] },

  // 4. Cybersecurity (9)
  { id: "SEC_APPSEC", canonicalName: "Application Security (OWASP)", category: "Cybersecurity", synonyms: ["owasp", "appsec", "xss", "csrf", "sql injection"] },
  { id: "SEC_AUTH", canonicalName: "Auth & Access Control (RBAC/RLS)", category: "Cybersecurity", synonyms: ["rbac", "rls", "row level security", "oauth", "jwt", "iam"] },
  { id: "SEC_PRIVACY", canonicalName: "Data Privacy & Governance", category: "Cybersecurity", synonyms: ["data privacy", "dpdp", "hipaa", "gdpr", "anonymization", "pii protection"] },
  { id: "SEC_NET", canonicalName: "Network Security", category: "Cybersecurity", synonyms: ["network security", "tls", "firewalls", "vpn"] },
  { id: "SEC_CRYPTO", canonicalName: "Applied Cryptography", category: "Cybersecurity", synonyms: ["cryptography", "encryption", "hashing", "tls certificates"] },
  { id: "SEC_VULN", canonicalName: "Vulnerability Assessment", category: "Cybersecurity", synonyms: ["vapt", "vulnerability scanning", "penetration testing", "security audit"] },
  { id: "SEC_SOC", canonicalName: "Security Operations & Incident Response", category: "Cybersecurity", synonyms: ["soc", "siem", "incident response", "threat detection"] },
  { id: "SEC_CLOUD", canonicalName: "Cloud Security", category: "Cybersecurity", synonyms: ["cloud security", "secrets management", "least privilege"] },
  { id: "SEC_THREAT", canonicalName: "Threat Modeling", category: "Cybersecurity", synonyms: ["threat modeling", "stride", "risk assessment"] },

  // 5. Design (8)
  { id: "DES_UX", canonicalName: "UX Research & Flows", category: "Design", synonyms: ["ux", "ux research", "user flows", "usability testing"] },
  { id: "DES_UI", canonicalName: "UI Design & Systems", category: "Design", synonyms: ["ui design", "design systems", "visual design", "typography"] },
  { id: "DES_FIGMA", canonicalName: "Figma Prototyping", category: "Design", synonyms: ["figma", "wireframing", "prototyping"] },
  { id: "DES_A11Y", canonicalName: "Web Accessibility (WCAG)", category: "Design", synonyms: ["accessibility", "a11y", "wcag", "aria"] },
  { id: "DES_RESP", canonicalName: "Responsive Web Design", category: "Design", synonyms: ["responsive design", "mobile first", "adaptive layout"] },
  { id: "DES_INFO", canonicalName: "Information Architecture", category: "Design", synonyms: ["information architecture", "taxonomy design", "navigation"] },
  { id: "DES_PROD", canonicalName: "Product Thinking", category: "Design", synonyms: ["product design", "mvp scoping", "user journey"] },
  { id: "DES_DATA", canonicalName: "Dashboard & KPI Design", category: "Design", synonyms: ["dashboard design", "kpi visualization", "analytics ux"] },

  // 6. Domain Knowledge (12 - Health, Ayush & Interdisciplinary Research)
  { id: "DOM_HEALTH_INFO", canonicalName: "Health Informatics", category: "Domain Knowledge", synonyms: ["health informatics", "digital health", "ehr", "emr", "fhir", "hl7"] },
  { id: "DOM_CLINICAL_DATA", canonicalName: "Clinical Data Management", category: "Domain Knowledge", synonyms: ["clinical data", "cdm", "clinical trials", "crf", "gcp"] },
  { id: "DOM_AYUSH_KNOWLEDGE", canonicalName: "Ayush & Herbal Knowledge Systems", category: "Domain Knowledge", synonyms: ["ayurveda", "ayush", "herbal digitization", "tkdl", "pharmacopoeia", "namaste"] },
  { id: "DOM_EPIDEMIOLOGY", canonicalName: "Public Health & Epidemiology", category: "Domain Knowledge", synonyms: ["epidemiology", "public health", "disease surveillance"] },
  { id: "DOM_BIOINFO", canonicalName: "Bioinformatics Basics", category: "Domain Knowledge", synonyms: ["bioinformatics", "genomics data", "sequence analysis"] },
  { id: "DOM_PHARMA_REG", canonicalName: "Healthcare Regulatory Compliance", category: "Domain Knowledge", synonyms: ["regulatory affairs", "medical ethics", "clinical compliance", "abdm"] },
  { id: "DOM_RESEARCH_METH", canonicalName: "Research Methodology", category: "Domain Knowledge", synonyms: ["research methodology", "literature review", "study design", "experimental design"] },
  { id: "DOM_PATENT_IP", canonicalName: "Intellectual Property & Patents", category: "Domain Knowledge", synonyms: ["patents", "ipr", "prior art search", "traditional knowledge"] },
  { id: "DOM_MED_CODING", canonicalName: "Medical Terminology & Coding", category: "Domain Knowledge", synonyms: ["icd-10", "snomed", "medical coding", "ontology mapping"] },
  { id: "DOM_SUPPLY_HEALTH", canonicalName: "Healthcare Operations & Supply Chain", category: "Domain Knowledge", synonyms: ["hospital operations", "pharma supply chain", "inventory analytics"] },
  { id: "DOM_TELEMED", canonicalName: "Telemedicine & Patient Workflows", category: "Domain Knowledge", synonyms: ["telemedicine", "telehealth", "patient triage"] },
  { id: "DOM_PEDAGOGY", canonicalName: "Curriculum & FDP Design", category: "Domain Knowledge", synonyms: ["fdp", "curriculum design", "pedagogy", "outcome based education", "obe"] },

  // 7. Communication (8)
  { id: "COMM_TECH_WRITE", canonicalName: "Technical Writing & Documentation", category: "Communication", synonyms: ["technical writing", "documentation", "prd writing", "api docs"] },
  { id: "COMM_PRESENT", canonicalName: "Presentation & Storytelling", category: "Communication", synonyms: ["presentation", "pitching", "storytelling", "public speaking"] },
  { id: "COMM_STAKEHOLDER", canonicalName: "Stakeholder Communication", category: "Communication", synonyms: ["stakeholder management", "client communication", "requirement gathering"] },
  { id: "COMM_RESEARCH_PAPER", canonicalName: "Academic Paper & Grant Writing", category: "Communication", synonyms: ["paper writing", "grant writing", "manuscript preparation", "abstract writing"] },
  { id: "COMM_ACTIVE_LISTEN", canonicalName: "Active Listening & Feedback", category: "Communication", synonyms: ["active listening", "constructive feedback", "interpersonal communication"] },
  { id: "COMM_CROSS_FUNC", canonicalName: "Cross-Functional Collaboration", category: "Communication", synonyms: ["cross-functional", "team collaboration", "interdisciplinary work"] },
  { id: "COMM_DATA_STORY", canonicalName: "Data Storytelling", category: "Communication", synonyms: ["data storytelling", "executive summary", "insights reporting"] },
  { id: "COMM_VERBAL", canonicalName: "Professional Verbal Communication", category: "Communication", synonyms: ["verbal communication", "interview communication", "business communication"] },

  // 8. Leadership (7)
  { id: "LEAD_MENTOR", canonicalName: "Mentoring & Coaching", category: "Leadership", synonyms: ["mentoring", "coaching", "peer mentoring", "faculty mentorship"] },
  { id: "LEAD_PM", canonicalName: "Project & Sprint Planning", category: "Leadership", synonyms: ["project management", "agile", "scrum", "sprint planning"] },
  { id: "LEAD_DECISION", canonicalName: "Structured Decision Making", category: "Leadership", synonyms: ["decision making", "prioritization", "trade-off analysis"] },
  { id: "LEAD_CONFLICT", canonicalName: "Conflict Resolution", category: "Leadership", synonyms: ["conflict resolution", "negotiation", "mediation"] },
  { id: "LEAD_OWNERSHIP", canonicalName: "Ownership & Accountability", category: "Leadership", synonyms: ["ownership", "accountability", "initiative"] },
  { id: "LEAD_TEAM", canonicalName: "Team Coordination", category: "Leadership", synonyms: ["team leadership", "delegation", "team coordination"] },
  { id: "LEAD_INDUSTRY_LIAISON", canonicalName: "Academia-Industry Liaison", category: "Leadership", synonyms: ["industry liaison", "consultancy coordination", "mou execution"] },

  // 9. Professional Skills (8)
  { id: "PROF_PROB_SOLVE", canonicalName: "Analytical Problem Solving", category: "Professional Skills", synonyms: ["problem solving", "analytical thinking", "root cause analysis", "critical thinking"] },
  { id: "PROF_TIME", canonicalName: "Time Management", category: "Professional Skills", synonyms: ["time management", "deadline management", "prioritization"] },
  { id: "PROF_ETHICS", canonicalName: "Professional & Research Ethics", category: "Professional Skills", synonyms: ["ethics", "research ethics", "data ethics", "integrity"] },
  { id: "PROF_ADAPT", canonicalName: "Adaptability & Continuous Learning", category: "Professional Skills", synonyms: ["adaptability", "self-learning", "upskilling"] },
  { id: "PROF_ATTENTION", canonicalName: "Attention to Detail", category: "Professional Skills", synonyms: ["attention to detail", "accuracy", "qa mindset"] },
  { id: "PROF_REQ_ANALYSIS", canonicalName: "Business & Requirement Analysis", category: "Professional Skills", synonyms: ["business analysis", "requirements analysis", "brd", "user stories"] },
  { id: "PROF_CONSULTING", canonicalName: "Technical & Domain Consulting", category: "Professional Skills", synonyms: ["consulting", "advisory", "solution architecture"] },
  { id: "PROF_WORK_READY", canonicalName: "Workplace Readiness & Professionalism", category: "Professional Skills", synonyms: ["workplace readiness", "professionalism", "etiquette"] },
];

export const SKILL_MAP = new Map<string, Skill>(
  CANONICAL_SKILLS.map((s) => [s.id, s])
);

const NORMALIZED_ALIAS_MAP = new Map<string, string>();
for (const skill of CANONICAL_SKILLS) {
  NORMALIZED_ALIAS_MAP.set(skill.id.toLowerCase(), skill.id);
  NORMALIZED_ALIAS_MAP.set(skill.canonicalName.toLowerCase(), skill.id);
  for (const syn of skill.synonyms) {
    NORMALIZED_ALIAS_MAP.set(syn.toLowerCase().trim(), skill.id);
  }
}

export function isValidSkillId(skillId: string): boolean {
  return SKILL_MAP.has(skillId);
}

export function getSkillById(skillId: string): Skill | undefined {
  return SKILL_MAP.get(skillId);
}

export function normalizeSkillInput(raw: string): Skill | undefined {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return undefined;

  const exactId = NORMALIZED_ALIAS_MAP.get(cleaned);
  if (exactId) return SKILL_MAP.get(exactId);

  // Substring fallback only for multi-char queries that unambiguously match an alias
  if (cleaned.length >= 3) {
    for (const [alias, id] of NORMALIZED_ALIAS_MAP.entries()) {
      if (alias === cleaned || (alias.length >= 4 && cleaned.includes(alias))) {
        return SKILL_MAP.get(id);
      }
    }
  }
  return undefined;
}

export function validateSkillIds(ids: string[]): { valid: string[]; rejected: string[] } {
  const valid: string[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();

  for (const raw of ids) {
    if (SKILL_MAP.has(raw)) {
      if (!seen.has(raw)) {
        seen.add(raw);
        valid.push(raw);
      }
    } else {
      rejected.push(raw);
    }
  }
  return { valid, rejected };
}

export function inferParentSkills(skillIds: string[]): string[] {
  const result = new Set<string>(skillIds);
  for (const id of skillIds) {
    let curr = SKILL_MAP.get(id);
    while (curr?.parentId) {
      result.add(curr.parentId);
      curr = SKILL_MAP.get(curr.parentId);
    }
  }
  return Array.from(result);
}

export function getSkillCategories(): SkillCategory[] {
  return [
    "Programming",
    "Data/AI",
    "Cloud/DevOps",
    "Cybersecurity",
    "Design",
    "Domain Knowledge",
    "Communication",
    "Leadership",
    "Professional Skills",
  ];
}
