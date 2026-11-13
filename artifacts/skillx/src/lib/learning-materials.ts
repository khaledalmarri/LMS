// Curated links point to the certification providers' own learning resources.
// Course copy and exercises are SkillX guidance, not official exam questions.
export type LearningMaterial = {
  overview: string;
  learn: readonly string[];
  practice: string;
  sources: readonly { label: string; url: string }[];
};

const baStandard = "https://www.iiba.org/knowledgehub/the-business-analysis-standard/";
const ecbaBlueprint = "https://production.iiba.org/knowledgehub/certification/ecba-certification/about-ecba-certification/roadmap-to-ecba-certification/study-and-prepare/exam-blueprint-and-reference-map/";
const capmOutline = "https://www.pmi.org/-/media/pmi/documents/public/pdf/certifications/capm20ecofinal.pdf";
const kickoff = "https://www.pmi.org/kickoff";
const pl300Guide = "https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300";

const materials: Record<string, readonly LearningMaterial[]> = {
  "IIBA ECBA": [
    {
      overview: "A business analyst first understands a need, then helps people agree on a change that delivers value. A solution could be a process change, a service, or software.",
      learn: ["Describe the need, stakeholders and desired value.", "Separate the problem from a proposed solution.", "Identify how you would know the change worked."],
      practice: "Example: A clinic has long waits. Write one sentence for the problem, name two stakeholders, and suggest one way to measure improvement.",
      sources: [{ label: "IIBA: The Business Analysis Standard", url: baStandard }],
    },
    {
      overview: "Elicitation means finding out what people need. Interviews, observation and reviewing existing records can reveal different parts of the problem.",
      learn: ["List people affected by the change.", "Ask open questions before proposing solutions.", "Confirm your notes with the people you spoke to."],
      practice: "For the clinic example, write five interview questions for a receptionist, then summarize what you would confirm with them.",
      sources: [{ label: "IIBA: Elicitation and Collaboration", url: "https://www.iiba.org/knowledgehub/the-business-analysis-standard/5-applying-business-analysis-tasks/5-3-business-analysis-knowledge-areas/elicitation-and-collaboration/" }],
    },
    {
      overview: "A requirement states what a solution needs to achieve. A process map shows the steps people follow today and where a change could help.",
      learn: ["Write clear, testable requirements.", "Map the current and proposed processes.", "Check requirements with stakeholders and prioritize them."],
      practice: "Draw the steps from booking a clinic appointment to seeing a doctor. Write two requirements for reducing waiting time and a way to test each one.",
      sources: [{ label: "IIBA: Requirements Analysis and Design Definition", url: "https://www.iiba.org/knowledgehub/the-business-analysis-standard/5-applying-business-analysis-tasks/5-3-business-analysis-knowledge-areas/requirements-analysis-and-design-definition/" }, { label: "IIBA: The Business Analysis Standard", url: baStandard }],
    },
    {
      overview: "After a change is introduced, compare the result with the need. Review the official ECBA blueprint for the current exam scope; this path is a starting point, not a guarantee of exam readiness.",
      learn: ["Measure whether the solution creates value.", "Identify limitations and possible improvements.", "Use the current blueprint to plan further study."],
      practice: "Suppose waits drop from 50 to 35 minutes. Describe one benefit, one limitation, and one question you would investigate before recommending a next step.",
      sources: [{ label: "IIBA: Solution Evaluation", url: "https://www.iiba.org/knowledgehub/the-business-analysis-standard/5-applying-business-analysis-tasks/5-3-business-analysis-knowledge-areas/solution-evaluation/" }, { label: "IIBA: ECBA exam blueprint and reference map", url: ecbaBlueprint }],
    },
  ],
  "Microsoft PL-300": [
    {
      overview: "A data analyst turns raw data into answers people can use. Start by choosing a question and checking which data is needed to answer it.",
      learn: ["Tell the difference between a source, a table and a report.", "Define a simple business question.", "Check whether the available data supports the answer."],
      practice: "Imagine a shop wants to know which products sell best. List three columns you would collect and one chart that could help answer the question.",
      sources: [{ label: "Microsoft Learn: Get started with data analytics", url: "https://learn.microsoft.com/en-us/training/paths/data-analytics-microsoft/" }],
    },
    {
      overview: "Power Query helps connect to data and clean it before analysis. Correct data types and missing values before building charts.",
      learn: ["Connect to a data source.", "Inspect column types, duplicates and missing values.", "Apply repeatable cleaning steps and load the result."],
      practice: "Make a small sales table with one missing price and one duplicate row. Decide how you would fix each issue and explain why.",
      sources: [{ label: "Microsoft Learn: Prepare data for analysis with Power BI", url: "https://learn.microsoft.com/en-us/training/paths/prepare-data-power-bi/" }],
    },
    {
      overview: "A data model connects related tables. DAX measures calculate results based on the filters in a report.",
      learn: ["Identify keys that connect tables.", "Describe a one-to-many relationship.", "Create a simple measure such as total sales."],
      practice: "Create an Orders table and a Products table. Identify their shared key and explain how you would calculate sales by product.",
      sources: [{ label: "Microsoft Learn: Model data with Power BI", url: "https://learn.microsoft.com/en-us/training/paths/model-data-power-bi/" }],
    },
    {
      overview: "Choose visuals that answer a question clearly, then check how reports are shared and secured. Compare your learning with the current PL-300 study guide.",
      learn: ["Use a suitable chart and clear labels.", "Explain an insight in plain language.", "Review sharing and row-level security before publishing."],
      practice: "Sketch a sales dashboard with two charts and one headline insight. Describe who should be able to see the data.",
      sources: [{ label: "Microsoft Learn: Design effective reports", url: "https://learn.microsoft.com/en-us/training/paths/power-bi-effective/" }, { label: "Microsoft Learn: Manage and secure Power BI", url: "https://learn.microsoft.com/en-us/training/paths/manage-secure-power-bi/" }, { label: "Microsoft Learn: PL-300 study guide", url: pl300Guide }],
    },
  ],
  "PMI CAPM": [
    {
      overview: "A project has a goal, a beginning and an end. A coordinator helps clarify outcomes, people involved and what needs to happen.",
      learn: ["State the project goal and expected result.", "Identify stakeholders and responsibilities.", "Recognize the difference between project work and routine operations."],
      practice: "Plan a one-day student event. Write the goal, three deliverables, and the people you need to involve.",
      sources: [{ label: "PMI: Kickoff project management course", url: kickoff }, { label: "PMI: CAPM exam content outline", url: capmOutline }],
    },
    {
      overview: "A plan breaks a project into manageable work. Scope says what is included; milestones show when key results are due.",
      learn: ["Define what is in and out of scope.", "Break work into tasks and milestones.", "Track schedule and budget changes."],
      practice: "For the student event, list five tasks, a due date for each, one cost, and a change you would reject as outside scope.",
      sources: [{ label: "PMI: Kickoff project management course", url: kickoff }, { label: "PMI: CAPM exam content outline, predictive domain", url: capmOutline }],
    },
    {
      overview: "Some projects plan most work up front; others adapt in short cycles. Risk tracking and clear updates help teams respond to change.",
      learn: ["Explain a predictive plan and an adaptive approach.", "Record a risk with a response.", "Choose who needs a project update and when."],
      practice: "A speaker cancels before the event. Describe the risk, your response, and the update you would send to the team.",
      sources: [{ label: "PMI: Kickoff project management course", url: kickoff }, { label: "PMI: CAPM exam content outline, agile domain", url: capmOutline }],
    },
    {
      overview: "The CAPM exam also covers business analysis. Use PMI's current outline to check all domains and the official exam page for eligibility and required education hours.",
      learn: ["Check the current four exam domains.", "Identify weak areas and plan further study.", "Check PMI's eligibility and training requirements before booking."],
      practice: "Make a study table with one row per CAPM domain. Rate your confidence and choose one official resource for your weakest domain.",
      sources: [{ label: "PMI: CAPM exam content outline", url: capmOutline }, { label: "PMI: CAPM exam preparation and eligibility", url: "https://www.pmi.org/certifications/certified-associate-capm/exam-prep" }],
    },
  ],
};

export function learningMaterial(examName: string | null, position: number): LearningMaterial | null {
  return examName ? materials[examName]?.[position - 1] ?? null : null;
}
