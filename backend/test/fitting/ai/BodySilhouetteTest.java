package fitting.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

import fitting.user.BodyDto;
import fitting.user.BodyType;

class BodySilhouetteTest {

	static BodyDto body(Double height, Double hip) {
		return new BodyDto(height, null, null, null, hip, null, null, null, null, null, BodyType.FEMALE);
	}

	/** Width and height in pixels of everything that is not the background colour. */
	static int[] figureSize(byte[] png, boolean black) throws IOException {
		BufferedImage image = ImageIO.read(new ByteArrayInputStream(png));
		int background = image.getRGB(0, 0);
		int minX = image.getWidth(), maxX = 0, minY = image.getHeight(), maxY = 0;
		for (int y = 0; y < image.getHeight(); y++) {
			for (int x = 0; x < image.getWidth(); x++) {
				if (image.getRGB(x, y) != background) {
					minX = Math.min(minX, x);
					maxX = Math.max(maxX, x);
					minY = Math.min(minY, y);
					maxY = Math.max(maxY, y);
				}
			}
		}
		return new int[] { maxX - minX, maxY - minY };
	}

	@Test
	void png_isAPicture_andTallerOrWiderBodiesDrawTallerOrWider() throws Exception {
		byte[] average = BodySilhouette.png(body(170.0, 94.0), false);
		assertThat(average).startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');

		int[] tall = figureSize(BodySilhouette.png(body(195.0, 94.0), false), false);
		int[] short_ = figureSize(BodySilhouette.png(body(150.0, 94.0), false), false);
		assertThat(tall[1]).isGreaterThan(short_[1]);

		int[] wide = figureSize(BodySilhouette.png(body(170.0, 120.0), false), false);
		int[] narrow = figureSize(BodySilhouette.png(body(170.0, 80.0), false), false);
		assertThat(wide[0]).isGreaterThan(narrow[0]);
	}

	@Test
	void png_colourContrastsWithItsBackground() throws Exception {
		for (boolean black : new boolean[] { false, true }) {
			BufferedImage image = ImageIO.read(new ByteArrayInputStream(BodySilhouette.png(body(170.0, 94.0), black)));
			assertThat(image.getRGB(image.getWidth() / 2, image.getHeight() / 2)).isNotEqualTo(image.getRGB(0, 0));
		}
	}

	@Test
	void png_emptyOrExtremeValues_stillDrawAPerson() throws Exception {
		BodyDto extreme = new BodyDto(9999.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, null);
		int[] size = figureSize(BodySilhouette.png(extreme, true), true);
		assertThat(size[0]).isPositive();
		assertThat(size[1]).isPositive();
	}
}
