import 'package:flutter/material.dart';

class GoogleLogoIcon extends StatelessWidget {
  final double size;
  const GoogleLogoIcon({super.key, this.size = 20});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _GoogleLogoPainter(),
      ),
    );
  }
}

class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final double w = size.width;
    final double r = w / 2;
    final center = Offset(r, r);
    final double stroke = w * 0.19;
    final rect = Rect.fromCircle(center: center, radius: r - stroke / 2);

    canvas.save();
    // Clip strictly to the outer G circle so the crossbar stays flush on the edge.
    canvas.clipPath(Path()..addOval(Rect.fromCircle(center: center, radius: r)));

    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    // Red (top arc)
    paint.color = const Color(0xFFEA4335);
    canvas.drawArc(rect, 3.68, 1.82, false, paint);

    // Yellow (left arc)
    paint.color = const Color(0xFFFBBC05);
    canvas.drawArc(rect, 2.08, 1.62, false, paint);

    // Green (bottom arc)
    paint.color = const Color(0xFF34A853);
    canvas.drawArc(rect, 0.48, 1.62, false, paint);

    // Blue (bottom-right arc)
    paint.color = const Color(0xFF4285F4);
    canvas.drawArc(rect, -0.02, 0.56, false, paint);

    // Crisp horizontal blue crossbar from center to outer right arc
    final barPaint = Paint()
      ..style = PaintingStyle.fill
      ..color = const Color(0xFF4285F4);
    final barRect = Rect.fromLTWH(
      center.dx + stroke * 0.05,
      center.dy - stroke / 2,
      r - stroke * 0.05,
      stroke,
    );
    canvas.drawRect(barRect, barPaint);
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
