import Utils from './Utils';

export default class Fake {
  private static ALPHABETS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

  private static FOURTH_LETTER = [...'PCHABGJLFT'];

  public static mobile(): number {
    return 60 * Math.pow(10, 8) + Utils.random(1, 99999999);
  }

  public static pan(): string {
    const alphabetsLength = this.ALPHABETS.length - 1;
    const pan = [
      this.ALPHABETS[Utils.random(0, alphabetsLength)],
      this.ALPHABETS[Utils.random(0, alphabetsLength)],
      this.ALPHABETS[Utils.random(0, alphabetsLength)],
      this.FOURTH_LETTER[Utils.random(0, this.FOURTH_LETTER.length - 1)],
      this.ALPHABETS[Utils.random(0, alphabetsLength)],
      Utils.random(0, 9),
      Utils.random(0, 9),
      Utils.random(0, 9),
      Utils.random(0, 9),
      this.ALPHABETS[Utils.random(0, alphabetsLength)],
    ];
    return pan.join('');
  }

  public static aadhaar(): string {
    let aadhaar = '';
    for (let i = 0; i < 11; i++) {
      aadhaar += Math.floor(Math.random() * 10);
    }
    aadhaar = '1' + aadhaar;
    let sum = 0;
    for (let i = 0; i < 11; i++) {
      let digit = parseInt(aadhaar[i]);
      if (i % 2 === 0) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      sum += digit;
    }
    const checkDigit = (10 - (sum % 10)) % 10;
    aadhaar += checkDigit;
    return aadhaar;
  }

  public static email(): string {
    const characters = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const domain = 'example.com';
    let username = '';

    for (let i = 0; i < 10; i++) {
      username += characters.charAt(Math.floor(Math.random() * characters.length));
    }

    return `${username}@${domain}`;
  }
}
