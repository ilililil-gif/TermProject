package fitting.ai;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

class BackgroundRemoverTest {

	private static byte[] png(BufferedImage image) throws Exception {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "png", out);
		return out.toByteArray();
	}

	private static BufferedImage white(int w, int h) {
		BufferedImage image = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
		var g = image.createGraphics();
		g.setColor(Color.WHITE);
		g.fillRect(0, 0, w, h);
		g.dispose();
		return image;
	}

	@Test
	void cutOut_trimsTheEmptyMargin_soTheGarmentFillsThePicture() throws Exception {
		BufferedImage source = white(400, 600);
		var g = source.createGraphics();
		g.setColor(new Color(30, 40, 90));
		g.fillRect(150, 200, 100, 150); // a garment in the middle of a lot of white
		g.dispose();

		BufferedImage result = ImageIO.read(new ByteArrayInputStream(BackgroundRemover.cutOut(png(source))));

		// 100 x 150 plus the small margin on each side, not 400 x 600
		assertThat(result.getWidth()).isBetween(100, 130);
		assertThat(result.getHeight()).isBetween(150, 180);
		assertThat(result.getRGB(0, 0) >>> 24).isZero(); // the corner is still see-through
		assertThat(result.getRGB(result.getWidth() / 2, result.getHeight() / 2) >>> 24).isEqualTo(255);
	}

	@Test
	void cutOut_aStraySpeckFarAway_doesNotKeepTheMargin() throws Exception {
		BufferedImage source = white(400, 600);
		var g = source.createGraphics();
		g.setColor(new Color(30, 40, 90));
		g.fillRect(150, 200, 100, 150);
		g.fillRect(8, 8, 2, 2); // a speck in the corner
		g.dispose();

		BufferedImage result = ImageIO.read(new ByteArrayInputStream(BackgroundRemover.cutOut(png(source))));

		assertThat(result.getWidth()).isBetween(100, 130);
		assertThat(result.getHeight()).isBetween(150, 180);
	}

	@Test
	void cutOut_twoSeparateParts_likeAPairOfShoes_areBothKept() throws Exception {
		BufferedImage source = white(400, 300);
		var g = source.createGraphics();
		g.setColor(new Color(120, 90, 40));
		g.fillRect(40, 120, 100, 60);
		g.fillRect(260, 120, 100, 60);
		g.dispose();

		BufferedImage result = ImageIO.read(new ByteArrayInputStream(BackgroundRemover.cutOut(png(source))));

		assertThat(result.getWidth()).isGreaterThanOrEqualTo(320); // from the left shoe to the right shoe
	}

	@Test
	void cutOut_aPictureWithNothingVisible_isKeptAsItIs() throws Exception {
		BufferedImage result = ImageIO.read(new ByteArrayInputStream(BackgroundRemover.cutOut(png(white(80, 60)))));

		assertThat(result.getWidth()).isEqualTo(80);
		assertThat(result.getHeight()).isEqualTo(60);
	}
}
