"use client";

import { GoDownload } from "react-icons/go";

export function GenerateButton({
  onGenerate,
  onDownload,
  canDownload = false,
  isDisabled,
  isLoading,
  progress,
  progressStage,
  showDownload,
  statusLabel = "mono1",
  characterCount,
  characterLimit,
  buttonText = "Generate Speech",
  className = "",
  fullWidth,
  showCharacterCount,
  showStatus = true,
}: {
  onGenerate: () => void;
  onDownload?: () => void;
  canDownload?: boolean;
  isDisabled?: boolean;
  isLoading?: boolean;
  progress?: number;
  progressStage?: string;
  showDownload?: boolean;
  statusLabel?: string;
  characterCount?: number;
  characterLimit?: number;
  buttonText?: string;
  className?: string;
  fullWidth?: boolean;
  showCharacterCount?: boolean;
  showStatus?: boolean;
}) {
  const clampedProgress =
    typeof progress === "number"
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : null;

  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      {isLoading && clampedProgress !== null && (
        <div className="w-full space-y-1">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span className="truncate pr-2">
              {progressStage || "Synthesizing speech..."}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-gray-900">
              {clampedProgress}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-black transition-all duration-300 ease-out"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex w-full flex-col-reverse items-center gap-4 md:flex-row md:justify-between">
        {(showStatus ||
          (showCharacterCount && characterCount !== undefined)) && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {showStatus && (
              <div className="flex items-center">
                <span className="text-xs text-gray-500">{statusLabel}</span>
              </div>
            )}

            {showCharacterCount &&
              characterCount !== undefined &&
              characterLimit !== undefined && (
                <p className="text-xs text-gray-500">
                  <span>{characterCount}</span> / <span>{characterLimit}</span>
                  <span className="ml-1 hidden sm:inline-block">
                    characters
                  </span>
                </p>
              )}
          </div>
        )}

        <div
          className={`flex items-center gap-3 ${fullWidth ? "w-full" : "w-full md:w-fit"}`}
        >
          {showDownload && (
            <button
              className={`hidden min-h-9 min-w-9 items-center justify-center rounded-lg border border-gray-200 bg-white lg:flex ${
                canDownload
                  ? "text-gray-800 hover:bg-gray-50"
                  : "cursor-not-allowed text-gray-300"
              }`}
              type="button"
              onClick={onDownload}
              disabled={!canDownload}
              title="Download latest audio"
            >
              <GoDownload className="h-4 w-4" />
            </button>
          )}

          <button
            className={`h-9 w-full whitespace-nowrap rounded-lg bg-black px-3 text-sm font-medium text-white ${isDisabled ? "cursor-not-allowed opacity-50" : "hover:bg-gray-800"}`}
            onClick={onGenerate}
            disabled={isDisabled || isLoading}
          >
            {isLoading ? (
              <div className="flex items-center justify-center">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span className="ml-2 tabular-nums">
                  {clampedProgress !== null
                    ? `Generating ${clampedProgress}%`
                    : buttonText}
                </span>
              </div>
            ) : (
              buttonText
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
