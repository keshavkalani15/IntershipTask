import { describe, expect, it } from "vitest";
import {
  getHomePathForRole,
  getRoleLabel,
  isValidRole,
  USER_ROLES,
} from "../../src/shared/roles";
import {
  normalizeEmail,
  validateEmail,
  validateLoginInput,
  validatePassword,
} from "../../src/shared/validation";

describe("shared roles", () => {
  it("recognizes only allowed roles", () => {
    expect(USER_ROLES).toEqual(["secretary", "project_manager"]);
    expect(isValidRole("secretary")).toBe(true);
    expect(isValidRole("project_manager")).toBe(true);
    expect(isValidRole("admin")).toBe(false);
    expect(isValidRole("")).toBe(false);
    expect(isValidRole(null)).toBe(false);
  });

  it("maps roles to home paths and labels", () => {
    expect(getHomePathForRole("secretary")).toBe("/secretary");
    expect(getHomePathForRole("project_manager")).toBe("/project-manager");
    expect(getRoleLabel("secretary")).toBe("Secretary");
    expect(getRoleLabel("project_manager")).toBe("Project Manager");
  });
});

describe("shared validation", () => {
  it("normalizes email casing and whitespace", () => {
    expect(normalizeEmail("  Secretary@RoadMonitor.Example.Test ")).toBe(
      "secretary@roadmonitor.example.test"
    );
  });

  it("validates email and password fields", () => {
    expect(validateEmail("")).toBe("Email address is required.");
    expect(validateEmail("not-an-email")).toBe("Enter a valid email address.");
    expect(validateEmail("user@example.test")).toBeUndefined();

    expect(validatePassword("")).toBe("Password is required.");
    expect(validatePassword("secret123")).toBeUndefined();

    const invalid = validateLoginInput("bad", "");
    expect(invalid.isValid).toBe(false);
    expect(invalid.fieldErrors.email).toBeDefined();
    expect(invalid.fieldErrors.password).toBeDefined();

    const valid = validateLoginInput("user@example.test", "secret123");
    expect(valid.isValid).toBe(true);
    expect(valid.fieldErrors).toEqual({});
  });
});
