import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #38BDF8 0%, #2563EB 45%, #1D4ED8 100%)",
          borderRadius: 40,
        }}
      >
        <svg
          width="136"
          height="136"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M22.2 21.2C24.8 18.7 28.2 17.3 32 17.3C35.8 17.3 39.2 18.7 41.8 21.2C40.1 22.3 38.4 23 36.7 23.4C35.3 22.4 33.7 21.8 32 21.8C30.3 21.8 28.7 22.4 27.3 23.4C25.6 23 23.9 22.3 22.2 21.2Z"
            fill="white"
          />
          <path
            d="M15.6 15.8C19.6 21.9 25.1 25.3 32 25.3C38.9 25.3 44.4 21.9 48.4 15.8C53.2 21.1 55.6 27.9 54.6 35.6C53.7 42.1 50.1 47.7 44.6 51.3C44.5 47.4 45.7 44.3 47.6 40.9C49.7 37.1 50.2 31.8 48.2 26.8C41.8 28.1 37.4 32.9 34.4 41.3C33.6 43.4 32.9 44.8 32 44.8C31.1 44.8 30.4 43.4 29.6 41.3C26.6 32.9 22.2 28.1 15.8 26.8C13.8 31.8 14.3 37.1 16.4 40.9C18.3 44.3 19.5 47.4 19.4 51.3C13.9 47.7 10.3 42.1 9.4 35.6C8.4 27.9 10.8 21.1 15.6 15.8Z"
            fill="white"
          />
          <path
            d="M20.2 31.4C23.8 33.4 26.2 37.6 26.7 43.8C22.4 41.9 19.8 37.6 20.2 31.4Z"
            fill="white"
          />
          <path
            d="M43.8 31.4C44.2 37.6 41.6 41.9 37.3 43.8C37.8 37.6 40.2 33.4 43.8 31.4Z"
            fill="white"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
