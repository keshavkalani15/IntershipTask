import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { getHomePathForRole } from "../../../../shared/roles";
import {
  validateLoginInput,
  type LoginFieldErrors,
} from "../../../../shared/validation";
import { Button } from "../../../components/ui/Button";
import { InlineAlert } from "../../../components/ui/InlineAlert";
import { PasswordField } from "../../../components/ui/PasswordField";
import { TextField } from "../../../components/ui/TextField";
import { useAuth } from "../hooks/useAuth";

export function LoginForm() {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formAlert, setFormAlert] = useState<{
    variant: "error" | "warning";
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validation = validateLoginInput(email, password);
    setFieldErrors(validation.fieldErrors);
    setFormAlert(null);

    if (!validation.isValid) {
      return;
    }

    setIsSubmitting(true);
    try {
      const outcome = await signIn(email, password);
      if (!outcome.ok) {
        setFormAlert({
          variant: outcome.kind === "credentials" ? "error" : "warning",
          message: outcome.message,
        });
        return;
      }

      navigate(getHomePathForRole(outcome.user.role), { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit} noValidate>
      {formAlert ? (
        <InlineAlert variant={formAlert.variant} message={formAlert.message} />
      ) : null}

      <TextField
        id="login-email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        label="Email address"
        placeholder="name@department.example"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (fieldErrors.email) {
            setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }
        }}
        error={fieldErrors.email}
        disabled={isSubmitting}
        required
      />

      <PasswordField
        id="login-password"
        name="password"
        autoComplete="current-password"
        label="Password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (fieldErrors.password) {
            setFieldErrors((prev) => ({ ...prev, password: undefined }));
          }
        }}
        error={fieldErrors.password}
        disabled={isSubmitting}
        required
      />

      <Button type="submit" variant="primary" fullWidth disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
