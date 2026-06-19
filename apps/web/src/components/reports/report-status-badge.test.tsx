import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReportStatusBadge } from "./report-status-badge";

describe("ReportStatusBadge", () => {
  it("renders russian label", () => {
    render(<ReportStatusBadge status="ACCEPTED" />);

    expect(screen.getByText("Принят")).toBeTruthy();
  });
});
