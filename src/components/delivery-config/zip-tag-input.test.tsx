import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  cleanup();
});

import { ZipTagInput } from "@/components/delivery-config/zip-tag-input";

describe("ZipTagInput", () => {
  it("adds a valid ZIP without showing an error", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    fireEvent.change(input, { target: { value: "62704" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add ZIP" }));

    expect(onChange).toHaveBeenCalledWith(["62704"]);
    expect(
      screen.queryByText("Enter a 5-digit US ZIP code"),
    ).not.toBeInTheDocument();
  });

  it("does not show an error when Add is clicked after blur already added the ZIP", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    const addButton = screen.getByRole("button", { name: "+ Add ZIP" });

    fireEvent.change(input, { target: { value: "62704" } });
    fireEvent.blur(input);
    fireEvent.click(addButton);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["62704"]);
    expect(
      screen.queryByText("Enter a 5-digit US ZIP code"),
    ).not.toBeInTheDocument();
  });

  it("shows an error for non-empty invalid ZIP", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add ZIP" }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a 5-digit US ZIP code")).toBeInTheDocument();
  });

  it("shows an error when Add is clicked with empty draft", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Add ZIP" }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a 5-digit US ZIP code")).toBeInTheDocument();
  });

  it("shows an error when Enter is pressed with empty draft", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a 5-digit US ZIP code")).toBeInTheDocument();
  });

  it("does not show an error on blur with empty draft", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.queryByText("Enter a 5-digit US ZIP code"),
    ).not.toBeInTheDocument();
  });

  it("shows an error on blur with non-empty invalid ZIP", () => {
    const onChange = vi.fn();
    render(<ZipTagInput zips={[]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("62704");
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a 5-digit US ZIP code")).toBeInTheDocument();
  });
});