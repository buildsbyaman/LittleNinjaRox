"use client";

import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import styles from "./registration-form-dialog.module.css";
import { useDialogFocus } from "./use-dialog-focus";
import type { ChildProfile } from "./child-profiles";
import type { OpenEvent } from "@/lib/parent-registrations";
import { isValidMobileNumber, sanitizePhoneInput } from "@/lib/mobile-number";

export type RegistrationFormDraft = {
  guardianPhone: string;
  relationship: string;
  medicalNotes: string;
  consentParticipation: boolean;
  consentMedical: boolean;
  consentPhotos: boolean;
  registrationOptionId?: string;
};

export function RegistrationFormDialog({ event, profiles, selectedChildIds, form: regForm, phoneTouched, pendingPayment, busy, suspended, onClose, onAddChild, onToggleChild, onFormChange, onPhoneBlur, onProceed }: {
  event: OpenEvent;
  profiles: ChildProfile[];
  selectedChildIds: string[];
  form: RegistrationFormDraft;
  phoneTouched: boolean;
  pendingPayment: boolean;
  busy: boolean;
  suspended: boolean;
  onClose: () => void;
  onAddChild: () => void;
  onToggleChild: (id: string) => void;
  onFormChange: (next: RegistrationFormDraft) => void;
  onPhoneBlur: () => void;
  onProceed: () => void;
}) {
  const dialogRef = useDialogFocus(!suspended, !busy, onClose);
  const options = event.registrationOptions ?? [];
  const selectedOption = options.length
    ? options.find((opt) => opt.id === regForm.registrationOptionId) ?? null
    : null;
  const effectiveFee = selectedOption ? selectedOption.fee : event.fee;
  return createPortal(

          <div
            className="child-modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !busy) onClose();
            }}
          >
            <section
              ref={dialogRef}
              tabIndex={-1}
              className="child-modal admin-modal-wide"
              role="dialog"
              aria-modal="true"
              aria-labelledby="register-modal-title"
            >
              <h2 id="register-modal-title">Register for {event.name}</h2>
              {event.venue && <p>{event.venue}</p>}
              {pendingPayment && <p role="alert" className={styles.pendingPayment}>Payment pending. Check its status and retry if unpaid in <a href="/dashboard#tab-registrations">Registrations on your dashboard</a>.</p>}

              <div className="admin-modal-fields">
                {options.length > 0 && (
                  <div className="is-full" style={{ display: "grid", gap: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>
                      Select registration option
                    </span>
                    <div style={{ display: "grid", gap: 8 }}>
                      {options.map((option) => {
                        const checked = regForm.registrationOptionId === option.id;
                        return (
                          <label
                            key={option.id}
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              justifyContent: "space-between",
                              gap: 12,
                              padding: "10px 12px",
                              borderRadius: 10,
                              border: checked ? "1.5px solid #245941" : "1px solid var(--line)",
                              background: checked ? "#f3f8f5" : "transparent",
                              cursor: "pointer",
                            }}
                          >
                            <span style={{ display: "flex", alignItems: "flex-start", gap: 10, flex: 1, minWidth: 0 }}>
                              <input
                                type="radio"
                                name="registrationOption"
                                value={option.id}
                                checked={checked}
                                onChange={() =>
                                  onFormChange({
                                    ...regForm,
                                    registrationOptionId: option.id,
                                  })
                                }
                                style={{ width: 16, height: 16, minHeight: 0, padding: 0, border: 0, boxShadow: "none", background: "transparent", flexShrink: 0, marginTop: 3, accentColor: "#245941" }}
                              />
                              <span style={{ flex: 1, minWidth: 0 }}>
                                <strong style={{ display: "block", fontSize: 14, color: "var(--ink)" }}>
                                  {option.label}
                                </strong>
                                {option.description && (
                                  <span style={{ display: "block", fontSize: 12.5, color: "var(--muted)" }}>
                                    {option.description}
                                  </span>
                                )}
                              </span>
                            </span>
                            <strong style={{ fontSize: 14, color: "var(--ink)", whiteSpace: "nowrap" }}>
                              ₹{option.fee.toLocaleString("en-IN")}
                            </strong>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="is-full" style={{ display: "grid", gap: 8 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 500, color: "var(--ink)" }}>
                      Select children ({selectedChildIds.length} selected)
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddChild()}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        border: 0,
                        background: "transparent",
                        color: "#245941",
                        font: "inherit",
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Add new child
                    </button>
                  </div>
                  {profiles.length > 0 ? (
                    <div className={styles.childrenList}>
                      {profiles.map((c) => {
                        const checked = selectedChildIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`${styles.childOption}${checked ? ` ${styles.selected}` : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                onToggleChild(c.id);
                              }}
                            />
                            <strong>{c.name}</strong>
                            {c.school ? <small>{c.school}</small> : null}
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className={styles.emptyNote}>
                      No child profiles yet. Use &ldquo;+ Add new child&rdquo;
                      above to add one.
                    </p>
                  )}
                </div>

                <label>
                  Guardian phone
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    aria-invalid={
                      regForm.guardianPhone.trim() !== "" &&
                      !isValidMobileNumber(regForm.guardianPhone)
                    }
                    value={regForm.guardianPhone}
                    onChange={(e) =>
                      onFormChange({
                        ...regForm,
                        guardianPhone: sanitizePhoneInput(e.target.value),
                      })
                    }
                    onBlur={() => onPhoneBlur()}
                  />
                  {(phoneTouched || regForm.guardianPhone.trim() !== "") &&
                    !isValidMobileNumber(regForm.guardianPhone) && (
                      <small className="field-error">
                        {regForm.guardianPhone.trim() === ""
                          ? "Mobile number is required"
                          : "Enter a valid 10-digit mobile number"}
                      </small>
                    )}
                </label>
                <label>
                  Relationship
                  <select
                    value={regForm.relationship}
                    onChange={(e) =>
                      onFormChange({ ...regForm, relationship: e.target.value })
                    }
                  >
                    <option value="Parent">Parent</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </label>
                <label className="is-full">
                  Medical notes (optional)
                  <textarea
                    value={regForm.medicalNotes}
                    onChange={(e) =>
                      onFormChange({ ...regForm, medicalNotes: e.target.value })
                    }
                  />
                </label>

                <div className="admin-checkbox-row">
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentParticipation}
                      onChange={(e) =>
                        onFormChange({
                          ...regForm,
                          consentParticipation: e.target.checked,
                        })
                      }
                    />{" "}
                    Participation consent
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentMedical}
                      onChange={(e) =>
                        onFormChange({
                          ...regForm,
                          consentMedical: e.target.checked,
                        })
                      }
                    />{" "}
                    Medical consent
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={regForm.consentPhotos}
                      onChange={(e) =>
                        onFormChange({
                          ...regForm,
                          consentPhotos: e.target.checked,
                        })
                      }
                    />{" "}
                    Photos consent
                  </label>
                </div>
              </div>

              <div className={styles.footer}>
                <span className={styles.feeNote}>
                  Registration fee:{" "}
                  <span>
                    {effectiveFee > 0
                      ? `₹${effectiveFee.toLocaleString("en-IN")} per child`
                      : "Free"}
                  </span>
                </span>
                <div className="child-modal-actions">
                  <button
                    type="button"
                    onClick={() => onClose()}
                    disabled={busy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={`primary${busy ? " is-busy" : ""}`}
                    onClick={onProceed}
                    disabled={
                      busy ||
                      selectedChildIds.length === 0 ||
                      (options.length > 0 && !selectedOption) ||
                      !isValidMobileNumber(regForm.guardianPhone) ||
                      !regForm.consentParticipation ||
                      !regForm.consentMedical
                    }
                  >
                    {busy ? (
                      <span className="child-action-spinner" />
                    ) : effectiveFee > 0 && selectedChildIds.length > 0 ? (
                      `Continue · ₹${(effectiveFee * selectedChildIds.length).toLocaleString("en-IN")}`
                    ) : (
                      "Continue"
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>,
    document.body,
  );
}
