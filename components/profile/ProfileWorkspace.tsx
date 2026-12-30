"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Mail,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import {
  Company,
  FacultyProfile,
  Institution,
  SelfDeclaredSkill,
  Skill,
  StudentProfile,
  TargetRole,
  User,
  WorkMode,
} from "@/lib/types/domain";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ErrorBanner, SuccessBanner } from "@/components/ui/StatusStates";
import AnimatedContent from "@/components/ui/AnimatedContent";

function roleWorkspacePath(role: User["role"]): string {
  switch (role) {
    case "student":
      return "/student";
    case "industry":
      return "/industry";
    case "academic":
      return "/academic";
    case "institution_admin":
    case "platform_admin":
      return "/institution";
  }
}

function splitTags(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ProfileWorkspace({
  initialUser,
  initialStudentProfile,
  initialFacultyProfile,
  initialCompany,
  initialInstitution,
  roles,
  skills,
}: {
  initialUser: User;
  initialStudentProfile: StudentProfile | null;
  initialFacultyProfile: FacultyProfile | null;
  initialCompany: Company | null;
  initialInstitution: Institution | null;
  roles: TargetRole[];
  skills: Skill[];
}) {
  const router = useRouter();
  const [user, setUser] = useState<User>(initialUser);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Common account field
  const [name, setName] = useState(initialUser.name);

  // Student fields
  const [education, setEducation] = useState(
    initialStudentProfile?.education ?? "B.Tech"
  );
  const [branch, setBranch] = useState(
    initialStudentProfile?.branch ?? "Computer Science & Health Informatics"
  );
  const [semester, setSemester] = useState(
    String(initialStudentProfile?.semester ?? 5)
  );
  const [cgpa, setCgpa] = useState(String(initialStudentProfile?.cgpa ?? 7.5));
  const [graduationYear, setGraduationYear] = useState(
    String(initialStudentProfile?.graduationYear ?? 2027)
  );
  const [location, setLocation] = useState(
    initialStudentProfile?.location ?? "New Delhi"
  );
  const [workMode, setWorkMode] = useState<WorkMode>(
    initialStudentProfile?.workMode ?? "hybrid"
  );
  const [targetRole, setTargetRole] = useState(
    initialStudentProfile?.targetRoles[0] ??
      roles[0]?.id ??
      "ROLE_HEALTH_DATA_ANALYST"
  );
  const [interestsText, setInterestsText] = useState(
    (initialStudentProfile?.interests ?? []).join(", ")
  );
  const [portfolioPublic, setPortfolioPublic] = useState(
    Boolean(initialStudentProfile?.portfolioPublic)
  );
  const [selfDeclaredSkills, setSelfDeclaredSkills] = useState<
    SelfDeclaredSkill[]
  >(initialStudentProfile?.selfDeclaredSkills ?? []);
  const [newSkillId, setNewSkillId] = useState(skills[0]?.id ?? "PROG_PYTHON");
  const [newSkillLevel, setNewSkillLevel] = useState<
    "Beginner" | "Intermediate" | "Advanced"
  >("Intermediate");
  const [resumeText, setResumeText] = useState("");
  const [extractingResume, setExtractingResume] = useState(false);

  // Industry fields
  const [companyName, setCompanyName] = useState(
    initialCompany?.name ?? `${initialUser.name} Organization`
  );
  const [sector, setSector] = useState(
    initialCompany?.sector ?? "Technology & Healthcare"
  );
  const [website, setWebsite] = useState(initialCompany?.website ?? "");
  const [companyStatus, setCompanyStatus] = useState(
    initialCompany?.verificationStatus ?? "pending"
  );

  // Academician fields
  const [discipline, setDiscipline] = useState(
    initialFacultyProfile?.discipline ?? "Ayurveda Informatics"
  );
  const [experienceYears, setExperienceYears] = useState(
    String(initialFacultyProfile?.experienceYears ?? 1)
  );
  const [researchText, setResearchText] = useState(
    (initialFacultyProfile?.researchInterests ?? []).join(", ")
  );
  const [teachingText, setTeachingText] = useState(
    (initialFacultyProfile?.teachingAreas ?? []).join(", ")
  );
  const [facultySkills, setFacultySkills] = useState<string[]>(
    initialFacultyProfile?.skills ?? []
  );

  // Institution admin field
  const [institutionName, setInstitutionName] = useState(
    initialInstitution?.name ?? "All India Institute of Ayurveda (AIIA)"
  );

  function addDeclaredSkill() {
    if (!newSkillId) return;
    setSelfDeclaredSkills((prev) => {
      const filtered = prev.filter((item) => item.skillId !== newSkillId);
      return [...filtered, { skillId: newSkillId, claimedLevel: newSkillLevel }];
    });
  }

  function addFacultySkill() {
    if (!newSkillId) return;
    setFacultySkills((prev) =>
      prev.includes(newSkillId) ? prev : [...prev, newSkillId]
    );
  }

  async function handleExtractResume() {
    if (resumeText.trim().length < 15) {
      setError("Paste at least 15 characters of resume or project text.");
      return;
    }
    setError(null);
    setSuccess(null);
    setExtractingResume(true);
    try {
      const res = await fetch("/api/ai/parse-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Resume skill extraction failed.");
        return;
      }
      const extracted = (data.skills ?? []) as Array<{
        skillId: string;
        claimedLevel: "Beginner" | "Intermediate" | "Advanced";
      }>;
      if (extracted.length === 0) {
        setError("No canonical skills matched in that text. Try adding technical terms.");
        return;
      }
      setSelfDeclaredSkills((prev) => {
        const map = new Map(prev.map((item) => [item.skillId, item]));
        for (const item of extracted) {
          map.set(item.skillId, {
            skillId: item.skillId,
            claimedLevel: item.claimedLevel,
          });
        }
        return Array.from(map.values());
      });
      setSuccess(
        `Extracted ${extracted.length} canonical skill(s) (${data.provenance?.provider ?? "ai"}). Click Save Profile Changes to store.`
      );
    } finally {
      setExtractingResume(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const payload: Record<string, unknown> = { name };

      if (user.role === "student") {
        payload.student = {
          education,
          branch,
          semester: Number(semester),
          cgpa: Number(cgpa),
          graduationYear: Number(graduationYear),
          targetRoles: [targetRole],
          interests: splitTags(interestsText),
          location,
          workMode,
          selfDeclaredSkills,
          portfolioPublic,
        };
      } else if (user.role === "industry") {
        payload.industry = {
          companyName,
          sector,
          website,
        };
      } else if (user.role === "academic") {
        payload.academic = {
          discipline,
          experienceYears: Number(experienceYears),
          researchInterests: splitTags(researchText),
          teachingAreas: splitTags(teachingText),
          skills: facultySkills,
        };
      } else if (
        user.role === "institution_admin" ||
        user.role === "platform_admin"
      ) {
        payload.institution = {
          institutionName,
        };
      }

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: User;
        company?: Company | null;
      };

      if (!res.ok) {
        setError(data.error ?? "Failed to update profile.");
        return;
      }

      if (data.user) {
        setUser(data.user);
      }
      if (data.company) {
        setCompanyStatus(data.company.verificationStatus);
      }

      setSuccess("Profile updated successfully.");
      router.refresh();
    } catch {
      setError("Network error while updating profile.");
    } finally {
      setSaving(false);
    }
  }

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader user={user} activePage="profile" />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <AnimatedContent trigger="mount" distance={28} duration={0.6}>
          <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-lg font-extrabold text-white">
                  {initials || "SB"}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-extrabold text-neutral-950 sm:text-2xl">
                      {user.name}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-neutral-800">
                      <ShieldCheck className="h-3 w-3" />
                      {user.role.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500">
                    <Mail className="h-3.5 w-3.5" />
                    {user.email}
                  </p>
                </div>
              </div>

              <Link
                href={roleWorkspacePath(user.role)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
              >
                Open My Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </AnimatedContent>

        {error ? <ErrorBanner message={error} /> : null}
        {success ? (
          <SuccessBanner message={success} onDismiss={() => setSuccess(null)} />
        ) : null}

        <AnimatedContent trigger="mount" distance={32} duration={0.65} delay={0.05}>
          <form onSubmit={handleSave} className="space-y-6">
            {/* Account Information */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-neutral-950">
                <UserIcon className="h-4 w-4" />
                Account Information
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Email Address (Read-only)
                  </label>
                  <input
                    id="profile-email"
                    disabled
                    value={user.email}
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-500"
                  />
                </div>
              </div>
            </section>

            {/* Student Profile Fields */}
            {user.role === "student" ? (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-950">
                  <GraduationCap className="h-4 w-4" />
                  Academic &amp; Career Preferences
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="stu-edu"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Degree / Education
                    </label>
                    <input
                      id="stu-edu"
                      required
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="stu-branch"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Branch / Specialization
                    </label>
                    <input
                      id="stu-branch"
                      required
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="stu-cgpa"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      CGPA (0–10)
                    </label>
                    <input
                      id="stu-cgpa"
                      type="number"
                      step="0.01"
                      min="0"
                      max="10"
                      required
                      value={cgpa}
                      onChange={(e) => setCgpa(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="stu-sem"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Semester (1–12)
                    </label>
                    <input
                      id="stu-sem"
                      type="number"
                      min="1"
                      max="12"
                      required
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="stu-grad"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Graduation Year
                    </label>
                    <input
                      id="stu-grad"
                      type="number"
                      min="2024"
                      max="2035"
                      required
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="stu-loc"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Location
                    </label>
                    <input
                      id="stu-loc"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="stu-mode"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Preferred Work Mode
                    </label>
                    <select
                      id="stu-mode"
                      value={workMode}
                      onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    >
                      <option value="hybrid">Hybrid</option>
                      <option value="remote">Remote</option>
                      <option value="onsite">Onsite</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="stu-role"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Target Role
                    </label>
                    <select
                      id="stu-role"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="stu-interests"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Interests (comma-separated)
                  </label>
                  <input
                    id="stu-interests"
                    value={interestsText}
                    onChange={(e) => setInterestsText(e.target.value)}
                    placeholder="Clinical AI, Ayurveda Informatics, Data Engineering"
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>

                {/* Self-declared skills */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-800">
                      Self-Declared Skills ({selfDeclaredSkills.length})
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      Separate from verified assessment &amp; certificate evidence
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selfDeclaredSkills.map((item) => {
                      const label =
                        skills.find((s) => s.id === item.skillId)?.canonicalName ??
                        item.skillId;
                      return (
                        <span
                          key={item.skillId}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800"
                        >
                          {label} · {item.claimedLevel}
                          <button
                            type="button"
                            onClick={() =>
                              setSelfDeclaredSkills((prev) =>
                                prev.filter((s) => s.skillId !== item.skillId)
                              )
                            }
                            aria-label={`Remove ${label}`}
                            className="text-neutral-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <select
                      aria-label="Choose skill to add"
                      value={newSkillId}
                      onChange={(e) => setNewSkillId(e.target.value)}
                      className="flex-1 min-w-[180px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                    >
                      {skills.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.canonicalName} ({s.category})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Choose skill level"
                      value={newSkillLevel}
                      onChange={(e) =>
                        setNewSkillLevel(
                          e.target.value as "Beginner" | "Intermediate" | "Advanced"
                        )
                      }
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                    <button
                      type="button"
                      onClick={addDeclaredSkill}
                      className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Skill
                    </button>
                  </div>

                  <div className="border-t border-neutral-200 pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-neutral-900">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Resume &amp; Bio Skill Extractor
                      </span>
                      <button
                        type="button"
                        disabled={extractingResume}
                        onClick={handleExtractResume}
                        className="rounded-lg border border-neutral-950 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-950 hover:bg-neutral-100 disabled:opacity-50"
                      >
                        {extractingResume ? "Extracting..." : "Extract Skills with AI"}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder="Paste resume summary or project bio (e.g., Built Python & Pandas NLP clinical data pipeline on PostgreSQL)..."
                      className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
                  <div>
                    <label
                      htmlFor="stu-portfolio-public"
                      className="flex cursor-pointer items-center gap-2 text-xs font-bold text-neutral-900"
                    >
                      <input
                        id="stu-portfolio-public"
                        type="checkbox"
                        checked={portfolioPublic}
                        onChange={(e) => setPortfolioPublic(e.target.checked)}
                        className="h-4 w-4 accent-neutral-950"
                      />
                      Enable Shareable Verified Skill Portfolio
                    </label>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Shares only verified skills, certificates, and mentor feedback (never unverified claims).
                    </p>
                  </div>
                  <Link
                    href={`/portfolio/${user.id}`}
                    className="rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-100"
                  >
                    Open Portfolio →
                  </Link>
                </div>
              </section>
            ) : null}

            {/* Industry Profile Fields */}
            {user.role === "industry" ? (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-bold text-neutral-950">
                    <Building2 className="h-4 w-4" />
                    Company Profile
                  </div>
                  <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-neutral-800">
                    Verification: {companyStatus}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ind-company"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Organization / Company Name
                    </label>
                    <input
                      id="ind-company"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ind-sector"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Sector
                    </label>
                    <input
                      id="ind-sector"
                      required
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ind-website"
                    className="block text-xs font-semibold text-neutral-700"
                  >
                    Website (Optional)
                  </label>
                  <input
                    id="ind-website"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.example"
                    className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                  />
                </div>
              </section>
            ) : null}

            {/* Academic Profile Fields */}
            {user.role === "academic" ? (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-950">
                  <GraduationCap className="h-4 w-4" />
                  Faculty &amp; Research Profile
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="acad-disc"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Discipline / Department
                    </label>
                    <input
                      id="acad-disc"
                      required
                      value={discipline}
                      onChange={(e) => setDiscipline(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acad-exp"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Experience (Years)
                    </label>
                    <input
                      id="acad-exp"
                      type="number"
                      min="0"
                      max="70"
                      required
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="acad-research"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Research Interests (comma-separated)
                    </label>
                    <input
                      id="acad-research"
                      value={researchText}
                      onChange={(e) => setResearchText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acad-teaching"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Teaching Areas (comma-separated)
                    </label>
                    <input
                      id="acad-teaching"
                      value={teachingText}
                      onChange={(e) => setTeachingText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                  <span className="block text-xs font-bold text-neutral-800">
                    Faculty Skills ({facultySkills.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {facultySkills.map((skillId) => {
                      const label =
                        skills.find((s) => s.id === skillId)?.canonicalName ??
                        skillId;
                      return (
                        <span
                          key={skillId}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800"
                        >
                          {label}
                          <button
                            type="button"
                            onClick={() =>
                              setFacultySkills((prev) =>
                                prev.filter((id) => id !== skillId)
                              )
                            }
                            aria-label={`Remove ${label}`}
                            className="text-neutral-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Choose faculty skill"
                      value={newSkillId}
                      onChange={(e) => setNewSkillId(e.target.value)}
                      className="flex-1 min-w-[180px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs"
                    >
                      {skills.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.canonicalName} ({s.category})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addFacultySkill}
                      className="inline-flex items-center gap-1 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Skill
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Institution Admin Fields */}
            {user.role === "institution_admin" ||
            user.role === "platform_admin" ? (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-neutral-950">
                  <Building2 className="h-4 w-4" />
                  Institution Details
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="inst-name"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Institution Name
                    </label>
                    <input
                      id="inst-name"
                      required
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-950 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inst-code"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Institution Code
                    </label>
                    <input
                      id="inst-code"
                      disabled
                      value={initialInstitution?.code ?? "AIIA-01"}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-500"
                    />
                  </div>
                </div>
              </section>
            ) : null}

            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-neutral-950">
                  Premium Plan &amp; Billing
                </h2>
                <p className="text-xs text-neutral-600">
                  Manage your Scholar Pro or Partner Growth subscription, campus promo codes, and invoices.
                </p>
              </div>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-2 text-xs font-bold text-neutral-950 transition hover:bg-neutral-100"
              >
                Manage Plan &amp; Invoices
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex items-center justify-end gap-3">
              <Link
                href={roleWorkspacePath(user.role)}
                className="rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-800 transition hover:bg-neutral-100"
              >
                Back to Workspace
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-neutral-950 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-neutral-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Profile Changes"}
              </button>
            </div>
          </form>
        </AnimatedContent>
      </main>

      <SiteFooter />
    </div>
  );
}
