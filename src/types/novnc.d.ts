declare module '@novnc/novnc' {
  export default class RFB {
    constructor(
      target: HTMLElement,
      url: string,
      options?: {
        credentials?: {
          username?: string;
          password?: string;
          target?: string;
        };
        shared?: boolean;
        repeaterID?: string;
        wsProtocols?: string[];
      }
    );
    scaleViewport: boolean;
    resizeSession: boolean;
    disconnect(): void;
    sendCtrlAltDel(): void;
    addEventListener(type: string, listener: (event: Event) => void): void;
  }
}
