import React from "react";
import ActionButton from "../../../shared/components/ActionButton";

export default function GoogleAuthButton({ onClick }) {
  return (
    <ActionButton
      type="button"
      variant="outline"
      onClick={onClick}
      className="mt-3"
    >
      <span>Continue with Google</span>
    </ActionButton>
  );
}
