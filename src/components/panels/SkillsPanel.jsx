import { SkillBar } from '../SkillBar.jsx';

const SKILLS = [
  ['HTML / CSS', 90],
  ['JavaScript', 82],
  ['UI 设计', 75],
  ['Minecraft 红石', 68]
];

export function SkillsPanel({ active }) {
  return (
    <section
      id="skills"
      className={`module-panel${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="skills-title"
    >
      <h2 className="section-title" id="skills-title">技能树</h2>
      {SKILLS.map(([label, value]) => (
        <SkillBar key={label} label={label} value={value} />
      ))}
    </section>
  );
}
