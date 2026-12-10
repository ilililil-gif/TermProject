package fitting.ai;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Line2D;
import java.awt.geom.Path2D;
import java.awt.geom.Rectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import javax.imageio.ImageIO;

import fitting.user.BodyDto;
import fitting.user.BodyType;

/**
 * The front-view figure of "내 정보 > 체형", drawn to scale as a picture. It is sent to the image model as a reference
 * so the figure's proportions follow the measurements; words alone are hardly followed. This is the same geometry as
 * frontend/src/user/body.ts and Silhouette.tsx, so what the user sees there is what the model is shown.
 */
final class BodySilhouette {

	private static final double WIDTH = 120, HEIGHT = 232, CENTER = 60, FLOOR = 226;
	/** Drawing units to pixels. */
	private static final double PIXELS = 4;

	private BodySilhouette() {
	}

	private static double clamp(double value, double min, double max) {
		return Math.min(max, Math.max(min, value));
	}

	private static double or(Double value, double fallback) {
		return value == null ? fallback : value;
	}

	/** The body with every main measurement present: what was not entered is the average for the body type and height. */
	static BodyDto filled(BodyDto body) {
		double avHeight, avShoulder, avChest, avWaist, avHip;
		if (body.type() == BodyType.MALE) {
			avHeight = 173; avShoulder = 44; avChest = 96; avWaist = 80; avHip = 94;
		} else if (body.type() == BodyType.FEMALE) {
			avHeight = 161; avShoulder = 39; avChest = 88; avWaist = 70; avHip = 97;
		} else {
			avHeight = 170; avShoulder = 42; avChest = 90; avWaist = 76; avHip = 94;
		}
		double height = clamp(or(body.height(), avHeight), 100, 220);
		double meters = height / 100;
		double scale = height / 170;
		double build = clamp(Math.sqrt(or(body.weight(), 22 * meters * meters) / (meters * meters) / 22), 0.75, 1.6);
		return new BodyDto(height, or(body.weight(), 22 * meters * meters), or(body.shoulder(), avShoulder * scale),
				or(body.waist(), avWaist * scale * build), or(body.hip(), avHip * scale * build),
				or(body.leg(), height * 0.45), or(body.chest(), avChest * scale * build), body.arm(), body.thigh(),
				body.torso(), body.type());
	}

	/** A PNG of the figure, in its own colour on a background that contrasts with it. */
	static byte[] png(BodyDto body, boolean black) {
		// Average sizes in cm of a 170 cm person, used for what was not entered.
		double avHeight, avShoulder, avChest, avWaist, avHip;
		if (body.type() == BodyType.MALE) {
			avHeight = 173; avShoulder = 44; avChest = 96; avWaist = 80; avHip = 94;
		} else if (body.type() == BodyType.FEMALE) {
			avHeight = 161; avShoulder = 39; avChest = 88; avWaist = 70; avHip = 97;
		} else {
			avHeight = 170; avShoulder = 42; avChest = 90; avWaist = 76; avHip = 94;
		}
		double height = clamp(or(body.height(), avHeight), 100, 220);
		double meters = height / 100;
		double bmi = or(body.weight(), 22 * meters * meters) / (meters * meters);
		double build = clamp(Math.sqrt(bmi / 22), 0.75, 1.6);
		double scale = height / 170;

		double shoulder = clamp(or(body.shoulder(), avShoulder * scale), 25, 70);
		double chest = clamp(or(body.chest(), avChest * scale * build), 60, 160) * 0.36;
		double waist = clamp(or(body.waist(), avWaist * scale * build), 40, 150) * 0.36;
		double hip = clamp(or(body.hip(), avHip * scale * build), 50, 160) * 0.36;
		double leg = clamp(or(body.leg(), height * 0.45), height * 0.36, height * 0.54);

		double top = FLOOR - height;
		double headRx = height * 0.047 * Math.sqrt(build);
		double headRy = height * 0.065;
		double shoulderY = top + height * 0.175;
		double crotchY = FLOOR - leg;
		double wanted = body.torso() == null ? (crotchY - shoulderY) * 0.6 : clamp(body.torso(), 30, 60) - 4;
		double waistY = shoulderY + clamp(wanted, 22, Math.max(22, crotchY - shoulderY - 10));
		double armLength = body.arm() == null ? 0 : clamp(body.arm(), 40, 90) - height * 0.34;
		double chestY = shoulderY + (waistY - shoulderY) * 0.45;
		double hipY = waistY + (crotchY - waistY) * 0.6;
		double armWidth = clamp(7.5 * scale * build, 4, 15);
		double thigh = Math.min(hip / 2 + 3, clamp(or(body.thigh(), 54 * scale * build), 30, 90) * 0.28);
		double ankle = clamp(7 * scale * Math.sqrt(build), 4, 12);
		double armEndY = crotchY + height * 0.02 + armLength;

		double c = CENTER;
		double hs = shoulder / 2, hc = chest / 2, hw = waist / 2, hh = hip / 2;

		BufferedImage image = new BufferedImage((int) (WIDTH * PIXELS), (int) (HEIGHT * PIXELS), BufferedImage.TYPE_INT_RGB);
		var g = image.createGraphics();
		try {
			g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
			g.setColor(black ? Color.WHITE : new Color(205, 205, 205));
			g.fillRect(0, 0, image.getWidth(), image.getHeight());
			g.transform(AffineTransform.getScaleInstance(PIXELS, PIXELS));
			g.setColor(black ? Color.BLACK : Color.WHITE);

			g.fill(new Ellipse2D.Double(c - headRx, top, headRx * 2, headRy * 2));
			g.fill(new Rectangle2D.Double(c - headRx * 0.45, top + headRy * 1.7, headRx * 0.9, shoulderY - top - headRy * 1.7));

			Path2D torso = new Path2D.Double();
			torso.moveTo(c - hs * 0.45, shoulderY - 4);
			torso.quadTo(c - hs, shoulderY - 3, c - hs, shoulderY + 7);
			torso.curveTo(c - hs, shoulderY + 12, c - hc, chestY - 6, c - hc, chestY);
			torso.curveTo(c - hc, chestY + 8, c - hw, waistY - 8, c - hw, waistY);
			torso.curveTo(c - hw, waistY + 7, c - hh, hipY - 7, c - hh, hipY);
			torso.lineTo(c - hh, crotchY);
			torso.lineTo(c + hh, crotchY);
			torso.lineTo(c + hh, hipY);
			torso.curveTo(c + hh, hipY - 7, c + hw, waistY + 7, c + hw, waistY);
			torso.curveTo(c + hw, waistY - 8, c + hc, chestY + 8, c + hc, chestY);
			torso.curveTo(c + hc, chestY - 6, c + hs, shoulderY + 12, c + hs, shoulderY + 7);
			torso.quadTo(c + hs, shoulderY - 3, c + hs * 0.45, shoulderY - 4);
			torso.closePath();
			g.fill(torso);

			double kneeY = (crotchY + FLOOR) / 2;
			double reach = Math.max(hs, Math.max(hc, hh));
			for (int side : new int[] { -1, 1 }) {
				g.setStroke(new BasicStroke((float) armWidth, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
				g.draw(new Line2D.Double(c + side * (hs - armWidth * 0.35), shoulderY + armWidth * 0.4,
						c + side * (reach + armWidth * 0.7), armEndY));

				Path2D legPath = new Path2D.Double();
				legPath.moveTo(c + side * hh, crotchY - 1);
				legPath.curveTo(c + side * (2 + thigh), crotchY + 14, c + side * (2 + thigh * 0.75), kneeY - 8,
						c + side * (2 + thigh * 0.72), kneeY);
				legPath.lineTo(c + side * (2 + ankle), FLOOR - 3);
				legPath.lineTo(c + side * 2, FLOOR - 3);
				legPath.lineTo(c + side * 0.8, crotchY + 6);
				legPath.lineTo(c + side * 0.8, crotchY - 1);
				legPath.closePath();
				g.fill(legPath);
				g.fill(new Ellipse2D.Double(c + side * (2 + ankle * 0.7) - ankle * 0.85, FLOOR - 2 - 2.6, ankle * 1.7, 5.2));
			}
		} finally {
			g.dispose();
		}
		try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
			ImageIO.write(image, "png", out);
			return out.toByteArray();
		} catch (IOException e) {
			throw new IllegalStateException("The body picture could not be made.", e);
		}
	}
}
