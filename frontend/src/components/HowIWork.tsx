import React from "react";
import "./HowIWork.css";

const STEPS = [
  { title: "Understand", text: "Sit down with the business and find out what is really needed." },
  { title: "Design", text: "Choose the architecture and write the decision down." },
  { title: "Plan", text: "Split the work and assign it across the team." },
  { title: "Build", text: "Code, review, and test in small steps." },
  { title: "Run", text: "Keep production stable and learn from it." },
];

const HowIWork: React.FC = () => (
  <div className="how">
    <h3 className="about-block-title" id="how-title">How I work</h3>
    <ol className="how-steps" aria-labelledby="how-title">
      {STEPS.map((step) => (
        <li className="how-step" key={step.title} tabIndex={0}>
          <h4 className="how-step-title">{step.title}</h4>
          <p>{step.text}</p>
        </li>
      ))}
    </ol>
  </div>
);

export default HowIWork;
