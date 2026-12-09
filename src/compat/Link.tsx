import React from "react";
import { Link as RouterLink, useNavigate, useLocation } from "react-router-dom";

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  replace?: boolean;
  scroll?: boolean;
  prefetch?: boolean;
}

const Link: React.FC<LinkProps> = ({
  href,
  replace,
  scroll: _scroll,
  prefetch: _prefetch,
  onClick,
  children,
  ...rest
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:") || href.startsWith("tel:")) {
    return (
      <a href={href} onClick={onClick} {...rest}>
        {children}
      </a>
    );
  }

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented) return;

    if (href.includes("#")) {
      const [pathPart, hashPart] = href.split("#");
      const targetPath = pathPart || "/";
      if (location.pathname === targetPath && hashPart) {
        e.preventDefault();
        const el = document.getElementById(hashPart);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        }
        window.history.pushState(null, "", href);
      } else if (hashPart) {
        e.preventDefault();
        navigate(href, { replace });
        setTimeout(() => {
          const el = document.getElementById(hashPart);
          if (el) el.scrollIntoView({ behavior: "smooth" });
        }, 120);
      }
    }
  };

  return (
    <RouterLink to={href} replace={replace} onClick={handleClick} {...rest}>
      {children}
    </RouterLink>
  );
};

export default Link;
