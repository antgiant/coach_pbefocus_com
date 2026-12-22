/*
 * Built-in content for PBE Coach: lessons, roles and the test day guide.
 * The lessons follow the PBE Team Dynamics Guide; coaches can reorder, edit,
 * hide or add lessons in Coach, and their changes are saved on their device.
 */
(function (root) {
  "use strict";

  var LESSONS = [
    {
      id: "cards",
      title: "Answer card formatting",
      goal: "Every member can set up an answer card for any kind of question, so the judges can read it and answers don't get mixed up.",
      minutes: 20,
      steps: [
        "Every card needs the team name, the question number, and answers that are clear, labeled and left aligned.",
        "True or false: write only True or False.",
        "Multiple blanks: the blanks on the card mirror the question. One line per line of the question, and blanks never touch.",
        "Short answer: one line for each part of the question. A two-part question gets two blanks on its line.",
        "Explain why: matching the card to the question prevents confused answers and makes the card easy for the judges to read."
      ],
      drill: "Give each child a sample true or false question, a multiple blanks question and a short answer question with several parts. Have them write out the answer card for each, without writing in the answers.",
      doneWhen: "The blanks are in the correct places, the spacing is good and the handwriting is good. If it's hard to read, has the wrong number of blanks, or is messy, explain what to fix and have them try again. Repeat with each child until they succeed."
    },
    {
      id: "answering",
      title: "Answering as primary and secondary block",
      goal: "Each question is answered quickly by the member who owns that block, with a partner backing them up.",
      minutes: 25,
      steps: [
        "Seating: each member has a different primary block and a secondary block that backs up someone else. Sit next to the person you back up.",
        "The primary member answers first, quickly and quietly, giving only the answers needed.",
        "True or false: say only \"True\" or \"False\".",
        "Multiple blanks: say only the words that fill the blanks, in order. Say \"blank\" for any you don't remember.",
        "The secondary member then answers: say \"Yes\" if everything is right, give a missing answer (\"The third blank is ...\"), or discuss any answer you disagree on or also don't know until time is up."
      ],
      drill: "Read questions from one block at a time. The primary member answers, the secondary member backs them up, and the coach points out anything slow or extra.",
      doneWhen: "Every pair can answer in order, saying \"blank\" for unknowns, without extra talk."
    },
    {
      id: "scribe",
      title: "The scribe and the question flow",
      goal: "The team moves from question to card to judge the same way every time.",
      minutes: 25,
      steps: [
        "The scribe sets up the card as soon as the question is presented.",
        "The team decides whether the scribe writes the answers or hands the set-up card to the member who owns that block. If a member asks to write their card, always hand it to them quickly.",
        "When the scribe writes: the primary member leans in and says just the answers while the scribe writes, then the secondary member agrees, disagrees or fills in what's missing.",
        "Discuss anything still unknown, then the scribe shows the card to both members for approval and turns it in.",
        "When a member writes: they write while saying the answers out loud, the secondary member checks the card as it is written, and the primary member turns it in.",
        "If the primary member doesn't know but the secondary member does, the secondary member takes the primary's place.",
        "After a card is turned in, the team may talk quietly. Don't talk to or distract the team while they are answering and writing."
      ],
      drill: "Run full question cycles with the real roles. Pause after each cycle to correct the flow.",
      doneWhen: "The team completes the flow without reminders."
    },
    {
      id: "timer",
      title: "Practice with the timer",
      goal: "The team keeps its accuracy at competition speed.",
      minutes: 30,
      steps: [
        "First, practice slowly with no timer. Pause after each question cycle to correct where needed.",
        "When the team does 3 questions in a row with no corrections, introduce the timer.",
        "Practice the same way with the timer, pausing after each question cycle to correct as needed.",
        "At competition, teams have about 10 to 15 seconds to turn in each card after the question is read."
      ],
      drill: "Use the Practice page here, or Score, with the timer on.",
      doneWhen: "The team turns in cards in time and still follows the card format."
    },
    {
      id: "team",
      title: "Building a good team",
      goal: "The team supports each other and represents God well, whatever the score.",
      minutes: 15,
      steps: [
        "Before testing: use the bathroom before testing and at intermission, and be in your seat on time. Avoid juice, sugary drinks and caffeine before or during testing. Testing does not stop for bathroom emergencies.",
        "Stay positive: never make unkind comments to each other, even when stressed, frustrated or angry.",
        "Support each other: if someone is struggling with their block, tell them it's OK and pray for them. Talk about problems with the coach and team outside the competition.",
        "Correct behavior that hurts the team: kindly ask a loud, distracting or negative member to stop, and ask again if they forget. If it continues, tell the coach at intermission.",
        "Never cheat. Integrity is more precious than winning.",
        "Avoid the appearance of cheating: keep eyes inside the circle, keep voices down, and don't signal or talk to anyone outside the team, especially the coach, during questioning. Save reports for intermission.",
        "Be a light: if the team gets tense, pray quietly together. How the team treats each other, other teams, the runner and the helpers is a brighter testimony than how it places."
      ],
      drill: "Talk through each point, then role-play one hard moment, such as a teammate who keeps missing answers in their block.",
      doneWhen: "Each member can say what they'd do in that moment."
    }
  ];

  var ROLES = {
    "Captain": [
      "Leads the team to work together",
      "Maintains focus",
      "Ensures mutual respect of teams and leaders",
      "Honestly reports scores, successes and concerns to coach and leaders",
      "Ensures the team follows club and competition rules",
      "Organizes the team for Pathfinder leaders at inspection and competition"
    ],
    "Scribe": [
      "Writes team answers within the time provided",
      "Writes neatly",
      "Follows the standard format for writing answers",
      "Submits the answer card to the grader"
    ],
    "Computer Entry": [
      "Types answers into the computer within the time provided",
      "Typing skills (speed and accuracy)"
    ]
  };

  var TEST_DAY = [
    {
      title: "Before",
      items: [
        "Testing is usually on Sabbath, with teams arriving around 9 a.m. to check in.",
        "Every team member reports in full Class A uniform. Pathfinder officials inspect and grade the team before testing.",
        "Pack the team's materials, and plan bathroom stops for before testing and at the break.",
        "Avoid juice, sugary drinks and caffeine before testing."
      ]
    },
    {
      title: "During",
      items: [
        "Each team is announced and marches to its testing station with its materials.",
        "Testing opens with prayer and an encouraging message.",
        "The test has 90 questions. Teams sit together and talk quietly so other teams can't overhear.",
        "The scribe labels the answer cards and records the answers. Teams have about 10 to 15 seconds to turn in each card after a question is read.",
        "There is one 10-minute break after question 45.",
        "Coaches stay outside the team circle. Team members save reports for the break."
      ]
    },
    {
      title: "Scoring",
      items: [
        "Teams, families and coaches attend a worship service while the judges review the cards.",
        "Scores are curved: the top team is given 100%, and the difference is added to every team's score.",
        "Teams scoring 90 to 100% earn 1st place, 80 to 89% 2nd place, and below 80% 3rd place."
      ]
    },
    {
      title: "After",
      items: [
        "Celebrate the team's effort and how they treated others, not only the placement.",
        "Note which blocks were hardest, and plan the next practices around them.",
        "Record the score for each member on the Team page."
      ]
    }
  ];

  var RESOURCES = [
    { name: "NAD Pathfinder Bible Experience (official rules, books and dates)", url: "https://nadpbe.org/" },
    { name: "All PBE resources on PBEfocus.com", url: "https://pbefocus.com/" },
    { name: "NAD PBE Coaches Forum (Telegram)", url: "https://t.me/nadpbecoachesforum" },
    { name: "PBE Quiz: practice questions and printable sets", url: "https://quiz.pbefocus.com/" },
    { name: "PBE Score: score practices and scrimmages", url: "https://score.pbefocus.com/" },
    { name: "PBE Karaoke: Scripture songs", url: "https://karaoke.pbefocus.com/" }
  ];

  root.CoachContent = { LESSONS: LESSONS, ROLES: ROLES, TEST_DAY: TEST_DAY, RESOURCES: RESOURCES };
})(typeof self !== "undefined" ? self : this);
