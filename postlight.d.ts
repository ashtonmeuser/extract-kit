declare module "@postlight/parser/dist/mercury.esm.js" {
  type Result =
    | { error?: false; title?: string | null; content?: string | null }
    | { error: true; message: string };
  const Parser: {
    parse(
      url: string,
      options: { html: string; fetchAllPages: boolean },
    ): Promise<Result>;
  };
  export default Parser;
}
