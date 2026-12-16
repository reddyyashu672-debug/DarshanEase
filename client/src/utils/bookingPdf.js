import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { formatDate } from './formatters';

/**
 * Checks whether a booking has verified authorization to display/download a QR pass.
 */
export const isPassIssued = (booking) =>
  Boolean(
    booking &&
      ['Confirmed', 'Completed'].includes(booking.status) &&
      booking.qrPayload &&
      booking.verificationToken
  );

/**
 * Generates a QR code data URL strictly from a verified booking's qrPayload.
 */
export const generateBookingQrDataUrl = async (booking) => {
  if (!isPassIssued(booking)) {
    throw new Error('QR pass is only generated after booking and payment confirmation.');
  }

  return QRCode.toDataURL(booking.qrPayload, {
    width: 240,
    margin: 2,
    color: {
      dark: '#4c1111',
      light: '#ffffff',
    },
  });
};

/**
 * Generates and downloads an official DarshanEase PDF confirmation pass with QR code.
 * Blocked unless the booking is Confirmed (Free or verified Paid).
 */
export const downloadBookingPdf = async (booking) => {
  if (!isPassIssued(booking)) {
    throw new Error(
      'Confirmation PDF can only be downloaded after payment/booking verification succeeds.'
    );
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const qrDataUrl = await generateBookingQrDataUrl(booking);
  const isFree = booking.isFreeBooking || Number(booking.totalAmount) === 0;

  // Header band
  doc.setFillColor(107, 29, 29);
  doc.rect(0, 0, 595, 92, 'F');
  doc.setFillColor(201, 154, 46);
  doc.rect(0, 92, 595, 4, 'F');

  doc.setTextColor(255, 248, 234);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('DarshanEase', 40, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(
    isFree ? 'Official Free Darshan Confirmation Pass' : 'Official Temple Darshan Confirmation Pass',
    40,
    66
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Ref: ${booking.bookingCode}`, 400, 44);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Status: ${booking.status}`, 400, 64);

  // Temple section
  let y = 132;
  doc.setTextColor(107, 29, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(booking.temple?.name || 'Sacred Temple', 40, y);

  y += 18;
  doc.setTextColor(90, 75, 65);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const locationParts = [
    booking.temple?.location?.address,
    booking.temple?.location?.city,
    booking.temple?.location?.state,
    booking.temple?.location?.country,
  ]
    .filter(Boolean)
    .join(', ');
  doc.text(locationParts || 'Location on pass', 40, y, { maxWidth: 340 });

  // QR code block on right
  doc.addImage(qrDataUrl, 'PNG', 415, 118, 130, 130);
  doc.setFontSize(8);
  doc.setTextColor(110, 90, 79);
  doc.text('Scan at Temple Gate', 442, 260);

  // Darshan & Slot details
  y += 38;
  doc.setDrawColor(234, 219, 200);
  doc.line(40, y, 385, y);
  y += 22;

  const addRow = (label, value) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(60, 45, 35);
    doc.text(label, 40, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value || 'N/A'), 175, y);
    y += 20;
  };

  addRow('Darshan Category:', `${booking.darshanService?.name || ''} (${booking.darshanType})`);
  addRow('Darshan Date:', formatDate(booking.darshanDate));
  addRow('Time Slot:', booking.timeSlot);
  addRow('Tickets Reserved:', booking.ticketQuantity);

  y += 12;
  doc.setTextColor(107, 29, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Devotee Information', 40, y);
  y += 20;

  addRow('Primary Devotee:', booking.devoteeDetails?.fullName);
  addRow('Email:', booking.devoteeDetails?.email);
  addRow('Phone:', booking.devoteeDetails?.phone);
  if (booking.devoteeDetails?.idProofType) {
    addRow(
      'ID Proof:',
      `${booking.devoteeDetails.idProofType}${
        booking.devoteeDetails.idProofNumber
          ? ` (${booking.devoteeDetails.idProofNumber})`
          : ''
      }`
    );
  }

  // Fare & Payment box
  y += 14;
  doc.setFillColor(252, 248, 242);
  doc.setDrawColor(234, 219, 200);
  doc.roundedRect(40, y, 515, isFree ? 84 : 112, 6, 6, 'FD');

  doc.setTextColor(107, 29, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(isFree ? 'Booking Fee Summary (Free Entry)' : 'Payment Breakdown (Razorpay Test Mode)', 56, y + 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(50, 40, 35);

  if (isFree) {
    doc.text('Official Entry Fee', 56, y + 44);
    doc.text('FREE (INR 0.00)', 440, y + 44);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(107, 29, 29);
    doc.text('Payment Status', 56, y + 66);
    doc.text('No Payment Required', 420, y + 66);
  } else {
    doc.text(
      `Tickets (${booking.ticketQuantity} x INR ${booking.pricePerTicket})`,
      56,
      y + 44
    );
    doc.text(`INR ${Number(booking.subtotal).toFixed(2)}`, 460, y + 44);

    doc.text('Convenience Charges', 56, y + 62);
    doc.text(`INR ${Number(booking.convenienceCharge).toFixed(2)}`, 460, y + 62);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(107, 29, 29);
    doc.text('Total Amount Paid (Test Mode)', 56, y + 82);
    doc.text(`INR ${Number(booking.totalAmount).toFixed(2)}`, 460, y + 82);

    if (booking.payment?.razorpayPaymentId || booking.payment?.methodLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(90, 75, 65);
      const methodPart = booking.payment?.methodLabel ? `Method: ${booking.payment.methodLabel}  |  ` : '';
      const idPart = booking.payment?.razorpayPaymentId ? `Payment ID: ${booking.payment.razorpayPaymentId}  |  ` : '';
      doc.text(
        `${methodPart}${idPart}Status: ${booking.payment.paymentStatus}`,
        56,
        y + 100
      );
    }
  }

  // Footer instructions
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110, 90, 79);
  doc.text(
    'Please arrive at least 20 minutes prior to your slot with a valid photo ID matching this booking.',
    40,
    780
  );

  doc.save(`DarshanEase-${booking.bookingCode}.pdf`);
};
