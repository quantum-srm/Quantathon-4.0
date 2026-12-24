import "./quark.css";

/** The site's little creature, hanging by both arms. Colour it with --quark. Decorative. */
export function Quark() {
  return (
    <svg className="quark" viewBox="0 0 40 44" width="42" height="46" aria-hidden="true" focusable="false">
      <path className="quark-limb" d="M11 18 C6 12 9 6 12 3 M29 18 C34 12 31 6 28 3 M14 39 v4 M26 39 v4" />
      <circle cx="12" cy="3.5" r="3" />
      <circle cx="28" cy="3.5" r="3" />
      <ellipse cx="20" cy="27" rx="15" ry="14" />
      <g className="quark-eyes">
        <circle className="white" cx="14.5" cy="25" r="5" />
        <circle className="white" cx="25.5" cy="25" r="5" />
        <circle className="pupil" cx="14.5" cy="25" r="2.4" />
        <circle className="pupil" cx="25.5" cy="25" r="2.4" />
      </g>
    </svg>
  );
}
