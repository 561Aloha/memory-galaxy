import React, { useState } from "react";

export default function SidePanel({ mode, selectedStar, onClose }) {
  const show = !!selectedStar;
  const [listItems] = useState([1]);
  const summaryText =
    selectedStar?.summary ||
    selectedStar?.content ||
    "No memory summary is available for this item yet.";
  const detailItems = [
    selectedStar?.source ? `Source: ${selectedStar.source}` : null,
    selectedStar?.role ? `Role: ${selectedStar.role}` : null,
    selectedStar?.timestamp
      ? `Saved: ${new Date(selectedStar.timestamp).toLocaleString()}`
      : null,
    selectedStar?.url ? `Link: ${selectedStar.url}` : null,
  ].filter(Boolean);

  return (
    <>
      {show && (
        <div className="sideBackdrop" onClick={onClose} aria-hidden="true" />
      )}

      <div
        className={`sideAppPanel ${show ? "open" : ""}`}
        onClick={(e) => e.stopPropagation()}
        style={{ pointerEvents: show ? "auto" : "none" }}
      >
        <div className="sideHeader">
          <div>
            <div className="sideTitle">
              {selectedStar?.name ?? "No star selected"}
            </div>
            <div className="sideSubtitle">
              {mode === "inside" ? "Inside view" : "Outside view"}
            </div>
          </div>

          <button className="closeBtn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="sideBody">
          {!selectedStar ? (
            <div className="emptyState">Click a star to see info.</div>
          ) : (
            <ul className="infoList">
              {selectedStar.info?.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          )}

          <h3>Summary</h3>
          <p>{summaryText}</p>

          <h3>Timeline ({listItems.length})</h3>
          <ul className="infoList">
            {listItems.map((item) => (
              <li key={item}>
                {selectedStar?.timestamp
                  ? new Date(selectedStar.timestamp).toLocaleString()
                  : "Timestamp unavailable"}
              </li>
            ))}
          </ul>

          <h3>Details</h3>
          <ul className="infoList">
            {detailItems.length > 0 ? (
              detailItems.map((item) => <li key={item}>{item}</li>)
            ) : (
              <li>No additional metadata available.</li>
            )}
          </ul>
        </div>
      </div>
    </>
  );
}
