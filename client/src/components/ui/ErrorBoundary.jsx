import { Component } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Card } from "./primitives.jsx";

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <Card className="w-full max-w-sm p-6" role="alert">
          <AlertCircle aria-hidden="true" size={25} className="mb-3 text-danger" />
          <h1 className="text-xl font-bold">The page could not load</h1>
          <p className="mt-2 text-sm text-muted-foreground">Reload CampusFlow to try again.</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>Reload</Button>
        </Card>
      </main>
    );
  }
}
