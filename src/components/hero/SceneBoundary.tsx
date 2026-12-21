"use client";

import { Component, type ReactNode } from "react";

/**
 * Falha na inicialização ou durante a execução do motor gráfico (ex.: erro a criar o contexto
 * WebGL, shader inválido, memória): em vez de deixar o banner partido, passa à composição
 * estática. O resto do site não é afectado.
 */
export class SceneBoundary extends Component<{ onError: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
