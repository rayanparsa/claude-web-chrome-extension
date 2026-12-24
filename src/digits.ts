// A number is left alone when it belongs to something technical: "S3", "v1.2",
// "TLS 1.3", "10.0.0.1", "user@2", "a/1".
const NUMBER =
  /(?<![\p{Script=Latin}\d_.,:/@#\\=+-])(?<!\p{Script=Latin}[ \u00A0])\d+(?:[.,:/]\d+)*(?![\p{Script=Latin}\d_@=+]|[-.,:/][\p{Script=Latin}\d])/gu;

export function toPersianDigits(text: string): string {
  return text.replace(NUMBER, (n) =>
    (n.match(/\./g)?.length ?? 0) > 1
      ? n
      : n.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d))),
  );
}
