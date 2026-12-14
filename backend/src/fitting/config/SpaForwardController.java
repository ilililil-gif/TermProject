package fitting.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * React Router handles these paths in the browser. Opening one directly
 * (or refreshing the page) must serve the single-page app, not a 404.
 */
@Controller
public class SpaForwardController {

	@GetMapping({
			"/login", "/signup", "/mine", "/me", "/likes", "/pictures", "/admin", "/public",
			"/editor", "/editor/**", "/outfits/**"
	})
	public String forwardToIndex() {
		return "forward:/index.html";
	}
}
