export function AboutPanel({ active }) {
  return (
    <section
      id="about"
      className={`module-panel${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="about-title"
    >
      <h2 className="section-title" id="about-title">关于我</h2>
      <p>先生不知何许人也，已不知其姓名</p>
    </section>
  );
}
