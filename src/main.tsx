import {Component, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

class AppBoundary extends Component<{children: ReactNode}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main role="alert" className="mx-auto max-w-xl p-8 text-[#142D28]">
      <h1 className="text-2xl font-semibold">Não foi possível abrir esta tela</h1>
      <p className="my-4">Recarregue a página para buscar a versão atual do Terra CAR.</p>
      <button className="rounded bg-[#004D32] px-4 py-2 text-white" onClick={()=>location.reload()}>Recarregar</button>
      <a className="ml-4 underline" href="/atlas">Abrir Atlas</a>
    </main>;
  }
}

createRoot(document.getElementById('root')!).render(<AppBoundary><App /></AppBoundary>);
