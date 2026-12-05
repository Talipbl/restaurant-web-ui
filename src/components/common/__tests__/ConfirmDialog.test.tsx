import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "../ConfirmDialog";

vi.mock("../../../context/AbpContext", () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || "",
  }),
}));

describe("ConfirmDialog", () => {
  it("renders the info style for an invalid runtime variant instead of throwing", () => {
    render(
      <ConfirmDialog
        isOpen
        title="İzin değişikliklerini kaydet"
        variant={"primary" as never}
        onConfirm={() => undefined}
      />,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByText("İzin değişikliklerini kaydet"),
    ).toBeInTheDocument();
  });
});
