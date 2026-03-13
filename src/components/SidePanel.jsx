import React, { useState } from "react";

export default function SidePanel({ mode, selectedStar, onClose }) {
  const show = !!selectedStar;

  const [listItems] = useState([1, 2, 3]);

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
          <p>
            You tend to prefer focused, asynchronous ways of working. You value
            clarity, autonomy, and thoughtful communication over constant meetings
            or real-time interruptions. Your preferences suggest you work best
            when you can control your time and context.
          </p>

          <h3>Timeline ({listItems.length})</h3>
          <ul className="infoList">
            {listItems.map((item) => (
              <li key={item}>List Item {item}</li>
            ))}
          </ul>

          <h3>Source Breakdown</h3>
          <ul className="infoList">
            {listItems.map((item) => (
              <li key={item}>List Item {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}