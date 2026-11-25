import { Link } from "react-router-dom";
import { Button } from "../../shared/ui";

export function HomePage() {
  return (
    <main className="shop-main home-page">
      <div className="home-hero">
        <div className="home-copy">
          <p className="muted" style={{ marginBottom: 8 }}>NIT Shop</p>
          <h1>Компьютерная техника и периферия</h1>
          <p className="muted" style={{ maxWidth: 420, marginBottom: 20 }}>
            Ноутбуки, мониторы, наушники и аксессуары для работы, учёбы и дома.
            Выберите подходящие устройства в каталоге.
          </p>
          <Link to="/catalog">
            <Button type="button" variant="primary">Перейти в каталог</Button>
          </Link>
        </div>
        <img
          className="home-image"
          src="https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=80"
          alt="Компьютерная техника"
          width={720}
          height={540}
        />
      </div>
    </main>
  );
}
