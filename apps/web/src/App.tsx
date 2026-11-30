import { Link, Outlet } from 'react-router-dom';

/** Общий каркас страниц: шапка с навигацией и контейнер контента. */
export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <Link className="app-brand" to="/">
          Language Flashcards
        </Link>
        <nav className="app-nav">
          <Link to="/">Модули</Link>
          <Link to="/login">Вход</Link>
        </nav>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
