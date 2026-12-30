# Demo Script & Acceptance Guide — SIH 26044

## 1. Seeded Demo Accounts (Demo Mode)
All accounts are clearly labeled as **DEMO** data and can be reset to their exact baseline at any time via the **Reset Demo Data** action (`POST /api/demo/reset`).

| Role | Email | Persona | Focus |
|---|---|---|---|
| **Student** | `ananya.sharma@aiia.demo.in` | Ananya Sharma (B.Tech CS / Health Informatics, Sem 6, CGPA 8.4) | Key 90s demo loop: assessment -> 83% match -> complete plan item -> evidence update -> rank rises |
| **Student (Ineligible test)** | `rohan.verma@aiia.demo.in` | Rohan Verma (Sem 4, CGPA 6.1) | Demonstrates hard eligibility gate (`Not eligible` even with strong skills) |
| **Industry** | `hr@ayurtech.demo.in` | AyurTech Diagnostics (Verified) | Post opportunity with AI skill extraction, rank candidates, shortlist, submit post-outcome feedback |
| **Academic** | `dr.meera@aiia.demo.in` | Dr. Meera Nair (Ayurveda Informatics & Clinical Data) | Discover & apply to FDPs, industry training, consultancy, research, mentorship |
| **Institution Admin** | `tpo@aiia.demo.in` | AIIA Placement & Skill Cell | 5+ KPIs, top skill gaps, internship pipeline, verification queue |
| **Platform Admin** | `admin@sih26044.demo.in` | Platform Integrity Admin | Taxonomy governance, audit logs, system health |

## 2. 4–6 Minute Judge Walkthrough
1. **Student Loop & Key 90-Second Moment (`/student`)**:
   - Sign in as **Ananya Sharma**.
   - Take or review the **Adaptive Skill Assessment** (technical + soft skills) and view **Skill Profile** (showing self-declared skills separately from verified/assessment evidence).
   - Open **Recommended Opportunities**: inspect a top opportunity (e.g., *Clinical Data Analytics Intern* at ~83% match), click **"Why this score?"** to view component breakdown (`skill`, `role`, `interest`, `location`, eligibility gate PASS) and missing skills.
   - Open the **14-Day Learning Plan**, mark a gap-closing item completed, add/verify evidence, and immediately watch the match score and rank rise.
   - Apply to the opportunity and track status (`applied -> shortlisted`).
2. **Industry Portal (`/industry`)**:
   - Switch to **AyurTech Diagnostics**.
   - Paste an unstructured job description into **Opportunity Builder** -> click **Extract Skills** (taxonomy-validated) -> publish.
   - Inspect **Ranked Candidates** sorted by deterministic compatibility score with evidence badges -> shortlist Ananya -> submit **Post-Outcome Feedback**, automatically creating verified workplace evidence.
3. **Institution Dashboard (`/institution`)**:
   - Switch to **AIIA Placement & Skill Cell**.
   - Review 5+ KPIs: Cohort Readiness Score, Internship Participation, Placement Shortlist/Selection Ratios, Top Skill Gaps, Industry Demand Trend.
   - Approve/reject pending company or certificate items in the **Verification Queue** (writes to `audit_logs`).
4. **Academic Portal (`/academic`)**:
   - Switch to **Dr. Meera Nair**.
   - Filter across **FDP**, **Industry Training**, **Research**, **Consultancy**, and **Mentorship** listings and submit an academic collaboration application.
