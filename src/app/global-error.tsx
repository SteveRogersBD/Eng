"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: "4rem auto",
          padding: "1.5rem",
          maxWidth: "42rem",
          fontFamily: "Arial, sans-serif",
          color: "#28232e",
        }}
      >
        <h1>The repository is temporarily unavailable</h1>
        <p>Please try again or contact the department administrator.</p>
        <button
          style={{
            padding: "12px 20px",
            background: "#510c76",
            color: "white",
            border: 0,
            borderRadius: 3,
            fontSize: "1rem",
            cursor: "pointer",
          }}
          onClick={reset}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
