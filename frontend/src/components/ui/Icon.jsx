const PATHS = {
  verified_user: (
    <>
      <path d="M12 2.5L20 5.7V11.8C20 16.9 16.6 20.8 12 22.3C7.4 20.8 4 16.9 4 11.8V5.7L12 2.5Z" />
      <path d="M9 12.2L11.2 14.4L15.4 10" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.2" />
    </>
  ),
  description: (
    <>
      <path d="M14 3.5H6.5C5.7 3.5 5 4.2 5 5V19C5 19.8 5.7 20.5 6.5 20.5H17.5C18.3 20.5 19 19.8 19 19V8.5L14 3.5Z" />
      <path d="M14 3.5V8.5H19" />
      <path d="M8.5 13H15.5M8.5 16.5H13.5" />
    </>
  ),
  add_circle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8.5V15.5M8.5 12H15.5" />
    </>
  ),
  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 12L18.2 5.8" />
    </>
  ),
  logout: (
    <>
      <path d="M9.5 4.5H5.5C4.7 4.5 4 5.2 4 6V18C4 18.8 4.7 19.5 5.5 19.5H9.5" />
      <path d="M14.5 8L19 12L14.5 16" />
      <path d="M9.5 12H18.5" />
    </>
  ),
  menu: <path d="M4 7H20M4 12H20M4 17H20" />,
  close: <path d="M6 6L18 18M18 6L6 18" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20 20" />
    </>
  ),
  notifications: (
    <>
      <path d="M6.5 16.5H17.5L16.2 14.2V10.5C16.2 8 14.3 6 12 6C9.7 6 7.8 8 7.8 10.5V14.2L6.5 16.5Z" />
      <path d="M10.2 19C10.6 19.8 11.3 20.2 12 20.2C12.7 20.2 13.4 19.8 13.8 19" />
    </>
  ),
  add: <path d="M12 5V19M5 12H19" />,
  arrow_forward: <path d="M5 12H19M13.5 6.5L19 12L13.5 17.5" />,
  arrow_back: <path d="M19 12H5M10.5 6.5L5 12L10.5 17.5" />,
  table_rows: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5H20.5M3.5 14.5H20.5" />
    </>
  ),
  download: (
    <>
      <path d="M12 4.5V15.5M7.5 11.5L12 16L16.5 11.5" />
      <path d="M5 19.5H19" />
    </>
  ),
  history: (
    <>
      <path d="M4.5 12A7.5 7.5 0 1 0 7 6.5" />
      <path d="M4.5 4.5V8H8" />
      <path d="M12 8.5V12.5L14.8 14" />
    </>
  ),
  block: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6.2 6.2L17.8 17.8" />
    </>
  ),
  tag: <path d="M9.5 4.5L7.5 19.5M16.5 4.5L14.5 19.5M4.5 9.5H19.5M4 14.5H19" />,
  qr_code_scanner: (
    <>
      <path d="M4 8V5.5C4 4.7 4.7 4 5.5 4H8M16 4H18.5C19.3 4 20 4.7 20 5.5V8M20 16V18.5C20 19.3 19.3 20 18.5 20H16M8 20H5.5C4.7 20 4 19.3 4 18.5V16" />
      <rect x="7.5" y="7.5" width="3.5" height="3.5" />
      <rect x="13" y="7.5" width="3.5" height="3.5" />
      <rect x="7.5" y="13" width="3.5" height="3.5" />
      <path d="M13 13H16.5V16.5" />
    </>
  ),
  upload_file: (
    <>
      <path d="M14 3.5H6.5C5.7 3.5 5 4.2 5 5V19C5 19.8 5.7 20.5 6.5 20.5H17.5C18.3 20.5 19 19.8 19 19V8.5L14 3.5Z" />
      <path d="M12 16.5V10.5M9.5 13L12 10.5L14.5 13" />
    </>
  ),
  videocam: (
    <>
      <rect x="3.5" y="6.5" width="12.5" height="11" rx="1.8" />
      <path d="M16 10.2L20.5 7.5V16.5L16 13.8Z" />
    </>
  ),
  fact_check: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.8" />
      <path d="M7.5 9.5H11.5M7.5 14H11.5M14 11.8L15.6 13.4L18.5 10" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11.5V16M12 8.2H12.01" />
    </>
  ),
  security: (
    <>
      <path d="M12 2.8L19.5 5.8V11.8C19.5 16.6 16.2 20.4 12 21.8C7.8 20.4 4.5 16.6 4.5 11.8V5.8L12 2.8Z" />
      <path d="M12 7.5V16.5M8 12H16" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="12" r="3.5" />
      <path d="M11.5 12H20M17.5 12V15M14.5 12V14.2" />
    </>
  ),
  visibility: (
    <>
      <path d="M2.5 12C4.6 8.1 8 6 12 6C16 6 19.4 8.1 21.5 12C19.4 15.9 16 18 12 18C8 18 4.6 15.9 2.5 12Z" />
      <circle cx="12" cy="12" r="2.7" />
    </>
  ),
  visibility_off: (
    <>
      <path d="M3 3L21 21" />
      <path d="M9.9 5.3C10.6 5.1 11.3 5 12 5C16 5 19.4 7.5 21.5 12C20.7 13.7 19.6 15.1 18.2 16.1" />
      <path d="M6.2 7.6C4.7 8.8 3.4 10.3 2.5 12C4.6 16.1 8 18.5 12 18.5C13.3 18.5 14.5 18.2 15.6 17.7" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="1.8" />
      <path d="M8 10.5V7.5C8 5.3 9.8 3.5 12 3.5C14.2 3.5 16 5.3 16 7.5V10.5" />
    </>
  ),
  verified: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2L11 14.7L15.8 9.8" />
    </>
  ),
  cancel: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9L15 15M15 9L9 15" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.8L21 19.5H3L12 3.8Z" />
      <path d="M12 10V14M12 17H12.01" />
    </>
  ),
  gpp_maybe: (
    <>
      <path d="M12 2.8L19.5 5.8V11.8C19.5 16.6 16.2 20.4 12 21.8C7.8 20.4 4.5 16.6 4.5 11.8V5.8L12 2.8Z" />
      <path d="M12 8.5V12.5M12 15.5H12.01" />
    </>
  ),
  search_off: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15L20 20M8.5 8.5L12.5 12.5M12.5 8.5L8.5 12.5" />
    </>
  ),
  check_circle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2L11 14.7L15.8 9.8" />
    </>
  ),
  remove_circle_outline: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12H15.5" />
    </>
  ),
  event_available: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="1.8" />
      <path d="M8 3.5V7M16 3.5V7M4 10H20M9.5 14.5L11.2 16.2L14.8 12.6" />
    </>
  ),
  qr_code_2: (
    <>
      <rect x="4" y="4" width="6" height="6" />
      <rect x="14" y="4" width="6" height="6" />
      <rect x="4" y="14" width="6" height="6" />
      <path d="M14 14H17V17H14Z M17 17H20V20H17Z" />
    </>
  ),
  unfold_more: <path d="M8 9.5L12 5.5L16 9.5M8 14.5L12 18.5L16 14.5" />,
  content_copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M6 15H5C4.2 15 3.5 14.3 3.5 13.5V5C3.5 4.2 4.2 3.5 5 3.5H13.5C14.3 3.5 15 4.2 15 5V6" />
    </>
  ),
  open_in_new: (
    <>
      <path d="M14 5H19V10" />
      <path d="M10 14L19 5" />
      <path d="M19 14V18.5C19 19.3 18.3 20 17.5 20H5.5C4.7 20 4 19.3 4 18.5V6.5C4 5.7 4.7 5 5.5 5H10" />
    </>
  ),
  folder_zip: (
    <>
      <path d="M3.5 6.5C3.5 5.7 4.2 5 5 5H9.5L11.5 7.5H19C19.8 7.5 20.5 8.2 20.5 9V17.5C20.5 18.3 19.8 19 19 19H5C4.2 19 3.5 18.3 3.5 17.5V6.5Z" />
      <path d="M12 10.5V16.5M10 12.5H14" />
    </>
  ),
};

export function Icon({ name, className = "h-4 w-4", ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...props}
    >
      {PATHS[name] || PATHS.info}
    </svg>
  );
}
