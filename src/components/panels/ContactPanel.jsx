export function ContactPanel({ active }) {
  return (
    <section
      id="contact"
      className={`module-panel${active ? ' is-active' : ''}`}
      hidden={!active}
      aria-labelledby="contact-title"
    >
      <h2 className="section-title" id="contact-title">找到我</h2>
      <div className="socials">
        <a className="social-btn" href="#" onClick={(event) => event.preventDefault()}>📮 邮箱</a>
        <a className="social-btn" href="#" onClick={(event) => event.preventDefault()}>🐙 GitHub</a>
        <a className="social-btn" href="#" onClick={(event) => event.preventDefault()}>🐦 Twitter</a>
        <a className="social-btn" href="https://space.bilibili.com/291978399" target="_blank" rel="noopener noreferrer">🎮 Bilibili</a>
      </div>
    </section>
  );
}
