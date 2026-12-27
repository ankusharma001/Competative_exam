import { Link } from "react-router-dom";

export function Breadcrumbs({ items }) {
  if (!items || items.length === 0) {
    return null;
  }
  return (
    <nav aria-label="Breadcrumb">
      <ol className="breadcrumbs">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          if (isLast || !item.to) {
            return (
              <li key={item.label} aria-current="page">
                {item.label}
              </li>
            );
          }
          return (
            <li key={item.label}>
              <Link to={item.to}>{item.label}</Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
