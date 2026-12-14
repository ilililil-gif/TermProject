package fitting.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class SpaForwardControllerTest {

	@Autowired
	MockMvc mvc;

	@Test
	void spaRoute_forwardsToIndex() throws Exception {
		mvc.perform(get("/outfits/1")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/login")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/editor")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/editor/7")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/me")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/likes")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/pictures")).andExpect(forwardedUrl("/index.html"));
		mvc.perform(get("/admin")).andExpect(forwardedUrl("/index.html"));
	}

	@Test
	void apiRoute_isNotForwarded() throws Exception {
		mvc.perform(get("/api/nope"))
				.andExpect(status().isUnauthorized())
				.andExpect(forwardedUrl(null));
	}
}
