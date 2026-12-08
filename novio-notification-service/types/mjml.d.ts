declare module 'mjml' {
  type MjmlError = {
    line: number;
    message: string;
    tagName?: string;
    formattedMessage?: string;
  };
  type MjmlOptions = {
    validationLevel?: 'strict' | 'soft' | 'skip';
    minify?: boolean;
    keepComments?: boolean;
    filePath?: string;
  };
  type MjmlResult = { html: string; json: unknown; errors: MjmlError[] };
  export default function mjml2html(input: string, options?: MjmlOptions): Promise<MjmlResult>;
}
