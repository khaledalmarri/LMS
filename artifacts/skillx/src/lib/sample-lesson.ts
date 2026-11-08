import type { StudyGuide } from "@workspace/api-client-react";

export const SAMPLE_PDF_URL = `${import.meta.env.BASE_URL}samples/water-cycle-lesson.pdf`;
export const SAMPLE_TITLE = "The water cycle (sample lesson)";

/** Same text as the downloadable sample PDF, one entry per page. */
export const SAMPLE_PAGES: { page: number; text: string }[] = [
  {
    page: 1,
    text: [
      "The Water Cycle: A Short Lesson",
      "Water on Earth moves in a continuous loop called the water cycle.",
      "The Sun provides the energy that drives it.",
      "Evaporation: heat turns liquid water from oceans, lakes and rivers into water vapour.",
      "Plants also release water vapour through their leaves. This is called transpiration.",
      "Condensation: as water vapour rises, the air cools and the vapour turns into tiny droplets.",
      "These droplets gather around dust particles and form clouds.",
    ].join("\n"),
  },
  {
    page: 2,
    text: [
      "Precipitation and Collection",
      "Precipitation: when cloud droplets join and grow heavy, they fall as rain, snow, sleet or hail.",
      "Collection: water gathers in oceans, lakes and rivers, or soaks into the ground.",
      "Water that soaks into the ground is called groundwater and can stay there for thousands of years.",
      "Runoff is water that flows over the land surface into streams and rivers.",
      "The total amount of water on Earth stays almost the same. It only changes form and place.",
    ].join("\n"),
  },
];

export const SAMPLE_GUIDE: StudyGuide = {
  explanation:
    "The water cycle is the continuous movement of water around the Earth, powered by the Sun. Water evaporates from oceans, lakes and rivers, and plants release vapour through transpiration. As the vapour rises and cools it condenses into droplets that form clouds [p. 1]. When droplets grow heavy they fall as precipitation. The water then collects in bodies of water, flows as runoff, or soaks in as groundwater, and the loop begins again. The total amount of water stays almost the same; it only changes form and location [p. 2].",
  keyPoints: [
    { text: "The Sun supplies the energy that drives the water cycle.", page: 1 },
    { text: "Evaporation turns liquid water into vapour; transpiration is the same release from plant leaves.", page: 1 },
    { text: "Condensation happens when rising vapour cools and forms droplets, which gather into clouds.", page: 1 },
    { text: "Precipitation is rain, snow, sleet or hail falling once droplets grow heavy.", page: 2 },
    { text: "Collected water ends up in oceans, lakes, rivers, runoff or groundwater.", page: 2 },
    { text: "Earth's total water stays almost constant; it only changes form and place.", page: 2 },
  ],
  questions: [
    {
      question: "What provides the energy that drives the water cycle?",
      options: ["The Moon", "The Sun", "Ocean currents", "Wind"],
      correctIndex: 1,
      explanation: "The lesson states that the Sun provides the energy that drives the cycle.",
      page: 1,
    },
    {
      question: "What is transpiration?",
      options: [
        "Rain soaking into the ground",
        "Clouds forming around dust",
        "Plants releasing water vapour through their leaves",
        "Water flowing over land into rivers",
      ],
      correctIndex: 2,
      explanation: "Transpiration is the release of water vapour from plant leaves.",
      page: 1,
    },
    {
      question: "Why does water vapour turn into droplets as it rises?",
      options: ["The air cools", "The air gets warmer", "It mixes with salt", "It is pulled by gravity"],
      correctIndex: 0,
      explanation: "Rising vapour meets cooler air and condenses into tiny droplets.",
      page: 1,
    },
    {
      question: "What is water that flows over the land surface into streams called?",
      options: ["Groundwater", "Condensation", "Precipitation", "Runoff"],
      correctIndex: 3,
      explanation: "Runoff is water that flows over the land surface into streams and rivers.",
      page: 2,
    },
    {
      question: "What happens to the total amount of water on Earth over time?",
      options: [
        "It steadily increases",
        "It stays almost the same",
        "It halves every thousand years",
        "It disappears into space",
      ],
      correctIndex: 1,
      explanation: "The total stays almost the same; water only changes form and place.",
      page: 2,
    },
  ],
};
