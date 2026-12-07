package fitting;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

import fitting.catalog.ImageProxyService.ImageProxyProperties;
import fitting.config.DataSeeder.SeedProperties;

@SpringBootApplication
@EnableConfigurationProperties({ ImageProxyProperties.class, SeedProperties.class })
public class FittingApplication {

	public static void main(String[] args) {
		SpringApplication.run(FittingApplication.class, args);
	}

}
