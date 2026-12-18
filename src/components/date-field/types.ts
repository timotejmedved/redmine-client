export type DateFieldProps = {
  label: string;
  /** "YYYY-MM-DD", or '' when not set. */
  value: string;
  onChange: (value: string) => void;
  /** Date to start from when the field is switched on (defaults to today). */
  suggested?: string;
};
