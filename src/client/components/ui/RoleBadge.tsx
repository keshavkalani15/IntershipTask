import { getRoleLabel, type UserRole } from "../../../shared/roles";

interface RoleBadgeProps {
  role: UserRole;
}

export function RoleBadge({ role }: RoleBadgeProps) {
  return (
    <span className="ui-role-badge">
      <span className="ui-role-badge__dot" aria-hidden="true" />
      <span>{getRoleLabel(role)}</span>
    </span>
  );
}
