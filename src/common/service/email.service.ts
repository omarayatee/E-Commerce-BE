import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, {
  Mail,
  SMTPPoolOptions,
  SMTPPoolSentMessageInfo,
} from 'nodemailer';

export enum ECommerceEmailSubjectEnum {
  ORDER_CONFIRMATION = 'Order Confirmation',
  ORDER_SHIPPED = 'Your Order Has Been Shipped',
  PAYMENT_RECEIPT = 'Payment Receipt',
}

@Injectable()
export class EmailService {
  private readonly APP_EMAIL: string;
  private readonly APP_PASSWORD: string;
  private readonly transporter: Mail<SMTPPoolSentMessageInfo, SMTPPoolOptions>;
  constructor(private readonly configService: ConfigService) {
    this.APP_EMAIL = this.configService.get<string>('APP_EMAIL') as string;
    this.APP_PASSWORD = this.configService.get<string>(
      'APP_PASSWORD',
    ) as string;
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.APP_EMAIL,
        pass: this.APP_PASSWORD,
      },
    });
  }

  private wrapper(title: string, body: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f7;font-family:Arial,Helvetica,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
                    <tr>
                        <td style="background:#111827;color:#ffffff;padding:20px 24px;font-size:20px;font-weight:bold;">
                            My Store
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px;color:#374151;font-size:15px;line-height:1.6;">
                            ${body}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:16px 24px;background:#f9fafb;color:#9ca3af;font-size:12px;text-align:center;">
                            © ${new Date().getFullYear()} My Store. All rights reserved.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
  }

  private itemsTable(
    items: { name: string; quantity: number; price: number }[] = [],
  ): string {
    return `
<table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;margin:16px 0;">
    <tr style="background:#f3f4f6;text-align:left;">
        <th>Item</th>
        <th>Qty</th>
        <th>Price</th>
    </tr>
    ${items
      .map(
        (item) => `
    <tr style="border-bottom:1px solid #e5e7eb;">
        <td>${item.name}</td>
        <td>${item.quantity}</td>
        <td>$${item.price.toFixed(2)}</td>
    </tr>`,
      )
      .join('')}
</table>`;
  }

  private button(text: string, url: string): string {
    return `
<a href="${url}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:bold;">
    ${text}
</a>`;
  }

  private readonly templates = {
    [ECommerceEmailSubjectEnum.ORDER_CONFIRMATION]: (data: any) => {
      return this.wrapper(
        'Order Confirmation',
        `
            <h2 style="margin-top:0;">Thanks for your order, ${data.name}!</h2>
            <p>We've received your order <strong>#${data.orderId}</strong> and we're getting it ready.</p>
            ${this.itemsTable(data.items)}
            <p style="font-size:17px;"><strong>Total: $${Number(data.total).toFixed(2)}</strong></p>
            <p>${this.button('View Order', data.orderUrl)}</p>
            `,
      );
    },

    [ECommerceEmailSubjectEnum.ORDER_SHIPPED]: (data: any) => {
      return this.wrapper(
        'Order Shipped',
        `
            <h2 style="margin-top:0;">Good news, ${data.name}! 📦</h2>
            <p>Your order <strong>#${data.orderId}</strong> is on its way.</p>
            <p>
                <strong>Carrier:</strong> ${data.carrier}<br />
                <strong>Tracking number:</strong> ${data.trackingNumber}<br />
                <strong>Estimated delivery:</strong> ${data.estimatedDelivery}
            </p>
            <p>${this.button('Track Package', data.trackingUrl)}</p>
            `,
      );
    },

    [ECommerceEmailSubjectEnum.PAYMENT_RECEIPT]: (data: any) => {
      return this.wrapper(
        'Payment Receipt',
        `
            <h2 style="margin-top:0;">Payment received ✅</h2>
            <p>Hi ${data.name}, we've received your payment for order <strong>#${data.orderId}</strong>.</p>
            <p>
                <strong>Amount paid:</strong> $${Number(data.total).toFixed(2)}<br />
                <strong>Payment method:</strong> ${data.paymentMethod}<br />
                <strong>Date:</strong> ${data.date}
            </p>
            <p>Keep this email as your receipt.</p>
            `,
      );
    },
  };

  verifyEmailTemplate(data: any): string {
    return this.templates[data.subject as ECommerceEmailSubjectEnum](data);
  }

  UserEmailKey({
    email,
    subject,
  }: {
    email: string;
    subject: ECommerceEmailSubjectEnum;
  }) {
    return `User::${email}::${subject}::OTP`;
  }

  UserEmailTrailsKey({
    email,
    subject,
  }: {
    email: string;
    subject: ECommerceEmailSubjectEnum;
  }) {
    return `${this.UserEmailKey({ email, subject })}::Trails`;
  }

  async sendEmail({
    to,
    cc,
    bcc,
    subject,
    text,
    html,
    attachments = [],
  }: {
    to?: string[];
    cc?: string[];
    bcc?: string[];
    subject?: string;
    text?: string;
    html?: string;
    attachments?: any[];
  }) {
    try {
      if (!to?.length && !cc?.length && !bcc?.length) {
        throw new BadGatewayException('Invalid recipients');
      }
      if (!html?.length && !text?.length && !attachments?.length) {
        throw new BadGatewayException('Invalid recipients');
      }

      const info = await this.transporter.sendMail({
        from: `"E_COMMERCE_MATARAWI" <${this.APP_EMAIL}>`,
        to,
        cc,
        bcc,
        subject,
        text,
        html,
        attachments,
      });
      console.log('Message sent:%s', info.messageId);

      console.log('Preview URL :%s', nodemailer.getTestMessageUrl(info));
    } catch (error) {
      console.log('Error while sending mail', error);
    }
  }
  
}