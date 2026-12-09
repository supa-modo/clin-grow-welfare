import { Component, lazy, Suspense, type ReactNode } from "react";

const Editor = lazy(() => import("./RichTextEditorContent"));

function EditorFallback() {
  return (
    <div className="min-h-48 rounded-lg border border-slate-200 p-4 text-sm text-slate-500">
      Loading agenda editor...
    </div>
  );
}

class EditorErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
          The agenda editor could not be opened. Close this dialog and try
          again.
        </p>
      );
    }
    return this.props.children;
  }
}

export function RichTextEditor(props: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <EditorErrorBoundary>
      <Suspense fallback={<EditorFallback />}>
        <Editor {...props} />
      </Suspense>
    </EditorErrorBoundary>
  );
}
