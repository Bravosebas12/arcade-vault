import type { AuthError, AuthField as FieldName } from "@/features/auth/model/auth";

type Props = Omit<React.ComponentProps<"input">, "id" | "name" | "onChange" | "value"> & {
  field: FieldName;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error: AuthError | null;
};

export const fieldId = (field: FieldName) => `auth-${field}`;

/** Labelled input that shows the error of its own field. */
export function AuthField({ field, label, value, onValueChange, error, ...input }: Props) {
  const id = fieldId(field);
  const invalid = error?.field === field;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={field}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        {...input}
      />
      {invalid && <div id={`${id}-error`} className="auth-error" role="alert">{error.message}</div>}
    </div>
  );
}

/** Error that belongs to no field (wrong credentials, network, ...). */
export function FormError({ error }: { error: AuthError | null }) {
  return error && !error.field ? <div className="auth-error" role="alert">{error.message}</div> : null;
}
